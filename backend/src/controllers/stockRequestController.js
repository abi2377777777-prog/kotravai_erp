const Company = require('../models/Company');
const CompanyProduct = require('../models/CompanyProduct');
const StockRequest = require('../models/StockRequest');
const StockItem = require('../models/StockItem');
const LedgerEntry = require('../models/LedgerEntry');
const { generateCode } = require('../models/Counter');
const { getClusterConfig } = require('../config/clusters');
const { paymentService } = require('../services/paymentService');
const { createAndEmitNotification } = require('../services/notificationService');
const { resolveBilingualPair } = require('../services/translationService');
const { runInTransaction } = require('../utils/transaction');
const { AppError, asyncHandler } = require('../utils/errors');
const { sendSuccess } = require('../utils/i18n');
const { parsePagination, buildSearchFilter, paginationMeta } = require('../utils/pagination');

/**
 * Cluster User creates a raw material request to a registered Company.
 */
const createStockRequest = asyncHandler(async (req, res) => {
  const { companyId, items, notes } = req.body;
  const clusterId = req.clusterId;
  const activeLang = req.lang || 'en';

  const company = await Company.findById(companyId).lean();
  if (!company || !company.isActive) {
    throw new AppError(404, 'NOT_FOUND', null, 'Company not found', 'நிறுவனம் கிடைக்கவில்லை');
  }

  const notesPair = await resolveBilingualPair({ singleValue: notes || '', activeLang });
  const normalizedItems = [];

  for (const item of items) {
    let product = null;
    if (item.companyProductId) {
      product = await CompanyProduct.findOne({
        _id: item.companyProductId,
        companyId: company._id,
        isActive: true,
      }).lean();
      if (!product) {
        throw new AppError(404, 'NOT_FOUND', { companyProductId: item.companyProductId });
      }
    } else {
      const searchName = (item.materialNameEn || item.materialNameTa || item.materialName || '').trim();
      product = await CompanyProduct.findOne({
        companyId: company._id,
        $or: [
          { nameEn: new RegExp(`^${searchName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
          { nameTa: searchName },
        ],
        isActive: true,
      }).lean();
    }

    let namePair;
    if (product) {
      namePair = { en: product.nameEn, ta: product.nameTa };
    } else {
      namePair = await resolveBilingualPair({
        enValue: item.materialNameEn,
        taValue: item.materialNameTa,
        singleValue: item.materialName,
        activeLang,
      });
    }

    normalizedItems.push({
      companyProductId: product ? product._id : null,
      materialNameEn: namePair.en,
      materialNameTa: namePair.ta,
      targetCategoryKey: item.targetCategoryKey || '',
      unit: item.unit || (product ? product.unit : 'kg'),
      requestedQuantity: Number(item.quantity || item.requestedQuantity),
      allowedQuantity: 0,
      unitPrice: product ? product.price : Number(item.unitPrice || 0),
      lineTotal: 0,
    });
  }

  const requestCode = await generateCode('stock_request_code', 'REQ-', 5);
  const stockRequest = await StockRequest.create({
    requestCode,
    clusterId,
    userId: req.user.id,
    companyId: company._id,
    items: normalizedItems,
    notes: notesPair.en || notes || '',
    status: 'pending',
    paymentStatus: 'skipped',
  });

  await createAndEmitNotification({
    recipientType: 'company',
    recipientId: company._id,
    messageCode: 'STOCK_REQUEST_CREATED',
    messages: {
      en: `New raw material request ${requestCode} from ${clusterId} cluster.`,
      ta: `${clusterId} கிளஸ்டரிலிருந்து புதிய மூலப்பொருள் கோரிக்கை ${requestCode} வந்துள்ளது.`,
    },
    category: 'stock_request',
    relatedEntityType: 'StockRequest',
    relatedEntityId: stockRequest._id,
    metadata: { requestCode, clusterId },
  });

  return sendSuccess(res, req, {
    statusCode: 201,
    messageCode: 'STOCK_REQUEST_CREATED',
    data: stockRequest,
  });
});

const listStockRequests = asyncHandler(async (req, res) => {
  const { page, limit, skip, search, sort } = parsePagination(req.query);
  const filter = {
    ...buildSearchFilter(search, ['requestCode', 'notes', 'items.materialNameEn', 'items.materialNameTa']),
  };

  if (req.user.role === 'cluster_user') {
    filter.clusterId = req.user.clusterId;
  } else if (req.user.role === 'company') {
    filter.companyId = req.user.id;
  } else if (req.user.role === 'super_admin') {
    if (req.query.clusterId) filter.clusterId = req.query.clusterId;
    if (req.query.companyId) filter.companyId = req.query.companyId;
  }

  if (req.query.status) {
    filter.status = req.query.status;
  }

  const [requests, total] = await Promise.all([
    StockRequest.find(filter)
      .populate('companyId', 'companyCode name email phone')
      .populate('userId', 'clusterId unitName unitNameTa email')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    StockRequest.countDocuments(filter),
  ]);

  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    data: requests,
    meta: paginationMeta(total, page, limit),
  });
});

const getStockRequestById = asyncHandler(async (req, res) => {
  const requestDoc = await StockRequest.findById(req.params.id)
    .populate('companyId', 'companyCode name email phone address')
    .populate('userId', 'clusterId unitName unitNameTa email')
    .lean();

  if (!requestDoc) throw new AppError(404, 'NOT_FOUND');

  if (req.user.role === 'cluster_user' && requestDoc.clusterId !== req.user.clusterId) {
    throw new AppError(403, 'FORBIDDEN');
  }
  if (req.user.role === 'company' && String(requestDoc.companyId._id) !== req.user.id) {
    throw new AppError(403, 'FORBIDDEN');
  }

  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    data: requestDoc,
  });
});

/**
 * Idempotent & transactional acceptance/rejection of StockRequest.
 * Guarantees duplicate API calls never duplicate stock transfers or ledger records.
 */
const respondToStockRequest = asyncHandler(async (req, res) => {
  const { action, rejectionReason, items: itemOverrides = [] } = req.body;
  const requestId = req.params.id;
  const activeLang = req.lang || 'en';

  let updatedRequest;
  let companyDoc;

  if (action === 'reject') {
    const existing = await StockRequest.findById(requestId);
    if (!existing) throw new AppError(404, 'NOT_FOUND');
    if (req.user.role === 'company' && String(existing.companyId) !== req.user.id) {
      throw new AppError(403, 'FORBIDDEN');
    }
    if (existing.status !== 'pending') {
      throw new AppError(409, 'STOCK_REQUEST_ALREADY_PROCESSED');
    }

    const reasonPair = await resolveBilingualPair({
      singleValue: rejectionReason || 'Rejected by company',
      activeLang,
    });

    const updated = await StockRequest.findOneAndUpdate(
      { _id: requestId, status: 'pending' },
      {
        $set: {
          status: 'rejected',
          rejectionReason: reasonPair.en,
          reviewedAt: new Date(),
          reviewedBy: existing.companyId,
        },
      },
      { new: true }
    );
    if (!updated) throw new AppError(409, 'STOCK_REQUEST_ALREADY_PROCESSED');

    await Promise.all([
      createAndEmitNotification({
        recipientType: 'cluster_user',
        recipientId: existing.userId,
        clusterId: existing.clusterId,
        messageCode: 'STOCK_REQUEST_REJECTED',
        messages: {
          en: `Raw material request ${existing.requestCode} was rejected: ${reasonPair.en}`,
          ta: `மூலப்பொருள் கோரிக்கை ${existing.requestCode} நிராகரிக்கப்பட்டது: ${reasonPair.ta}`,
        },
        category: 'stock_request',
        relatedEntityType: 'StockRequest',
        relatedEntityId: existing._id,
        metadata: { requestCode: existing.requestCode, reason: reasonPair.en },
      }),
      createAndEmitNotification({
        recipientType: 'company',
        recipientId: existing.companyId,
        messageCode: 'STOCK_REQUEST_REJECTED',
        messages: {
          en: `Request ${existing.requestCode} marked as rejected.`,
          ta: `கோரிக்கை ${existing.requestCode} நிராகரிக்கப்பட்டது.`,
        },
        category: 'stock_request',
        relatedEntityType: 'StockRequest',
        relatedEntityId: existing._id,
      }),
    ]);

    return sendSuccess(res, req, {
      messageCode: 'STOCK_REQUEST_REJECTED',
      data: updated,
    });
  }

  // ACCEPT FLOW — Single ACID MongoDB Transaction + Idempotency Guard
  const overrideMap = new Map();
  for (const ov of itemOverrides) {
    if (ov.itemId) overrideMap.set(String(ov.itemId), ov);
    if (ov.companyProductId) overrideMap.set(String(ov.companyProductId), ov);
  }

  updatedRequest = await runInTransaction(async (session) => {
    const reqDoc = await StockRequest.findById(requestId).session(session);
    if (!reqDoc) throw new AppError(404, 'NOT_FOUND');

    if (req.user.role === 'company' && String(reqDoc.companyId) !== req.user.id) {
      throw new AppError(403, 'FORBIDDEN');
    }
    if (reqDoc.status !== 'pending') {
      throw new AppError(409, 'STOCK_REQUEST_ALREADY_PROCESSED');
    }

    // Extra idempotency guard: ensure no procurement ledger already recorded for this request
    const existingLedger = await LedgerEntry.findOne({ stockRequestId: reqDoc._id }).session(session);
    if (existingLedger) {
      throw new AppError(409, 'STOCK_REQUEST_ALREADY_PROCESSED');
    }

    companyDoc = await Company.findById(reqDoc.companyId).session(session);
    const clusterCfg = getClusterConfig(reqDoc.clusterId);
    const defaultCategoryKey = clusterCfg ? clusterCfg.categories[0].key : 'raw_materials';

    let isPartial = false;
    let totalAmount = 0;
    const ledgerItems = [];
    const updatedItems = [];

    for (const item of reqDoc.items) {
      const ov =
        overrideMap.get(String(item._id)) ||
        (item.companyProductId ? overrideMap.get(String(item.companyProductId)) : null);

      const allowedQty =
        ov && ov.allowedQuantity !== undefined ? Number(ov.allowedQuantity) : item.requestedQuantity;

      if (allowedQty < 0 || allowedQty > item.requestedQuantity) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          { itemId: item._id, allowedQuantity: allowedQty, requestedQuantity: item.requestedQuantity },
          'allowedQuantity must be between 0 and requestedQuantity'
        );
      }

      if (allowedQty < item.requestedQuantity) {
        isPartial = true;
      }

      let product = null;
      if (item.companyProductId) {
        product = await CompanyProduct.findOne({
          _id: item.companyProductId,
          companyId: reqDoc.companyId,
        }).session(session);
      } else {
        product = await CompanyProduct.findOne({
          companyId: reqDoc.companyId,
          nameEn: new RegExp(`^${item.materialNameEn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
        }).session(session);
      }

      if (!product) {
        throw new AppError(
          404,
          'NOT_FOUND',
          { materialNameEn: item.materialNameEn },
          `Company product not found for ${item.materialNameEn}`
        );
      }

      // 1) Deduct company product stock atomically
      if (allowedQty > 0) {
        const deducted = await CompanyProduct.findOneAndUpdate(
          { _id: product._id, stockQuantity: { $gte: allowedQty } },
          { $inc: { stockQuantity: -allowedQty } },
          { new: true, session }
        );
        if (!deducted) {
          throw new AppError(409, 'INSUFFICIENT_COMPANY_STOCK', {
            productId: product._id,
            nameEn: product.nameEn,
            available: product.stockQuantity,
            requested: allowedQty,
          });
        }
      }

      const unitPrice = ov && ov.unitPrice !== undefined ? Number(ov.unitPrice) : product.price;
      const lineTotal = Number((allowedQty * unitPrice).toFixed(2));
      totalAmount += lineTotal;

      const updatedItem = {
        ...item.toObject(),
        companyProductId: product._id,
        materialNameEn: product.nameEn,
        materialNameTa: product.nameTa,
        allowedQuantity: allowedQty,
        unitPrice,
        lineTotal,
      };
      updatedItems.push(updatedItem);

      if (allowedQty > 0) {
        const categoryKey =
          item.targetCategoryKey && clusterCfg?.categories.some((c) => c.key === item.targetCategoryKey)
            ? item.targetCategoryKey
            : defaultCategoryKey;

        const existingStock = await StockItem.findOne({
          clusterId: reqDoc.clusterId,
          categoryKey,
          nameEn: product.nameEn,
          isLoadResource: false,
        }).session(session);

        if (existingStock) {
          const prevQty = existingStock.quantity || 0;
          const newQty = prevQty + allowedQty;
          const newTotalCost = Number(((existingStock.totalCost || 0) + lineTotal).toFixed(2));
          existingStock.quantity = newQty;
          existingStock.unitPrice = unitPrice;
          existingStock.totalCost = newTotalCost;
          existingStock.sourceCompanyId = reqDoc.companyId;
          existingStock.sourceRequestId = reqDoc._id;
          await existingStock.save({ session });
        } else {
          await StockItem.create(
            [
              {
                clusterId: reqDoc.clusterId,
                categoryKey,
                nameEn: product.nameEn,
                nameTa: product.nameTa,
                isLoadResource: false,
                quantity: allowedQty,
                unit: item.unit || product.unit,
                unitPrice,
                totalCost: lineTotal,
                sourceCompanyId: reqDoc.companyId,
                sourceRequestId: reqDoc._id,
                notes: `Transferred from ${companyDoc?.name || 'Company'} (${reqDoc.requestCode})`,
                notesTa: `${companyDoc?.name || 'நிறுவனம்'} இடமிருந்து மாற்றப்பட்டது (${reqDoc.requestCode})`,
              },
            ],
            { session }
          );
        }

        ledgerItems.push({
          materialNameEn: product.nameEn,
          materialNameTa: product.nameTa,
          quantity: allowedQty,
          unit: item.unit || product.unit,
          unitPrice,
          lineTotal,
        });
      }
    }

    const paymentResult = await paymentService.processPayment({
      amount: Number(totalAmount.toFixed(2)),
      entityType: 'StockRequest',
      entityId: String(reqDoc._id),
    });

    const finalStatus = isPartial ? 'partially_accepted' : 'accepted';

    // Conditional atomic status transition prevents race-condition double acceptance
    const savedReq = await StockRequest.findOneAndUpdate(
      { _id: reqDoc._id, status: 'pending' },
      {
        $set: {
          items: updatedItems,
          status: finalStatus,
          totalAmount: Number(totalAmount.toFixed(2)),
          paymentStatus: paymentResult.paymentStatus,
          paymentMeta: {
            provider: paymentResult.provider,
            referenceId: paymentResult.referenceId,
            recordedAt: paymentResult.recordedAt,
          },
          reviewedAt: new Date(),
          reviewedBy: reqDoc.companyId,
        },
      },
      { new: true, session }
    );

    if (!savedReq) {
      throw new AppError(409, 'STOCK_REQUEST_ALREADY_PROCESSED');
    }

    await LedgerEntry.create(
      [
        {
          clusterId: reqDoc.clusterId,
          entryType: 'procurement',
          companyId: reqDoc.companyId,
          companyName: companyDoc?.name || '',
          stockRequestId: reqDoc._id,
          descriptionEn: `Raw material procurement (${reqDoc.requestCode}) from ${companyDoc?.name || 'Company'}`,
          descriptionTa: `${companyDoc?.name || 'நிறுவனம்'} இடமிருந்து மூலப்பொருள் கொள்முதல் (${reqDoc.requestCode})`,
          items: ledgerItems,
          amount: Number(totalAmount.toFixed(2)),
          paymentStatus: paymentResult.paymentStatus,
          entryDate: new Date(),
        },
      ],
      { session }
    );

    return savedReq;
  });

  const messageCode =
    updatedRequest.status === 'partially_accepted'
      ? 'STOCK_REQUEST_PARTIALLY_ACCEPTED'
      : 'STOCK_REQUEST_ACCEPTED';

  await Promise.all([
    createAndEmitNotification({
      recipientType: 'cluster_user',
      recipientId: updatedRequest.userId,
      clusterId: updatedRequest.clusterId,
      messageCode,
      messages: {
        en: `Request ${updatedRequest.requestCode} accepted, stock transferred.`,
        ta: `கோரிக்கை ${updatedRequest.requestCode} ஏற்கப்பட்டது, சரக்கு மாற்றப்பட்டது.`,
      },
      category: 'stock_request',
      relatedEntityType: 'StockRequest',
      relatedEntityId: updatedRequest._id,
      metadata: {
        requestCode: updatedRequest.requestCode,
        status: updatedRequest.status,
        totalAmount: updatedRequest.totalAmount,
      },
    }),
    createAndEmitNotification({
      recipientType: 'company',
      recipientId: updatedRequest.companyId,
      messageCode,
      messages: {
        en: `You ${updatedRequest.status.replace('_', ' ')} request ${updatedRequest.requestCode} (₹${updatedRequest.totalAmount}).`,
        ta: `கோரிக்கை ${updatedRequest.requestCode} ஏற்கப்பட்டு சரக்கு மாற்றப்பட்டது (₹${updatedRequest.totalAmount}).`,
      },
      category: 'stock_request',
      relatedEntityType: 'StockRequest',
      relatedEntityId: updatedRequest._id,
      metadata: {
        requestCode: updatedRequest.requestCode,
        status: updatedRequest.status,
        totalAmount: updatedRequest.totalAmount,
      },
    }),
  ]);

  return sendSuccess(res, req, {
    messageCode,
    data: updatedRequest,
  });
});

module.exports = {
  createStockRequest,
  listStockRequests,
  getStockRequestById,
  respondToStockRequest,
};
