const Company = require('../models/Company');
const CompanyProduct = require('../models/CompanyProduct');
const StockRequest = require('../models/StockRequest');
const CustomerOrder = require('../models/CustomerOrder');
const { resolveBilingualPair } = require('../services/translationService');
const { AppError, asyncHandler } = require('../utils/errors');
const { sendSuccess } = require('../utils/i18n');
const { parsePagination, buildSearchFilter, paginationMeta } = require('../utils/pagination');

const listCompanies = asyncHandler(async (req, res) => {
  const { page, limit, skip, search, sort } = parsePagination(req.query);
  const filter = {
    isActive: true,
    ...buildSearchFilter(search, ['name', 'companyCode', 'address', 'description']),
  };

  const [companies, total] = await Promise.all([
    Company.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Company.countDocuments(filter),
  ]);

  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    data: companies,
    meta: paginationMeta(total, page, limit),
  });
});

const getCompanyProfileWithProducts = asyncHandler(async (req, res) => {
  const company = await Company.findById(req.params.id).lean();
  if (!company) {
    throw new AppError(404, 'NOT_FOUND');
  }

  const productFilter = { companyId: company._id, isActive: true };
  if (req.query.isRawMaterial === 'true') productFilter.isRawMaterial = true;
  if (req.query.isRawMaterial === 'false') productFilter.isRawMaterial = false;
  if (req.query.clusterId) productFilter.clusterId = req.query.clusterId;

  const products = await CompanyProduct.find(productFilter).sort({ createdAt: -1 }).lean();

  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    data: { company, products },
  });
});

const getOwnCompanyProfile = asyncHandler(async (req, res) => {
  const company = await Company.findById(req.user.id).lean();
  if (!company) throw new AppError(404, 'NOT_FOUND');

  const products = await CompanyProduct.find({ companyId: company._id, isActive: true })
    .sort({ createdAt: -1 })
    .lean();

  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    data: { company, products },
  });
});

const getCompanyDashboard = asyncHandler(async (req, res) => {
  const companyId = req.user.id;
  const [company, products, requests, orders] = await Promise.all([
    Company.findById(companyId).lean(),
    CompanyProduct.find({ companyId, isActive: true }).lean(),
    StockRequest.find({ companyId }).lean(),
    CustomerOrder.find({ companyId }).lean(),
  ]);
  if (!company) throw new AppError(404, 'NOT_FOUND');

  const totalProducts = products.length;
  const totalStock = products.reduce((s, p) => s + (p.stockQuantity || 0), 0);
  const pendingRequests = requests.filter((r) => r.status === 'pending').length;
  const acceptedRequests = requests.filter((r) => ['accepted', 'partially_accepted'].includes(r.status)).length;
  const rejectedRequests = requests.filter((r) => r.status === 'rejected').length;
  const totalOrders = orders.length;
  const completedOrders = orders.filter((o) => o.status === 'delivered').length;

  const orderRevenue = orders
    .filter((o) => o.status !== 'rejected')
    .reduce((s, o) => s + (o.finalTotal || 0), 0);
  const materialSupplyRevenue = requests
    .filter((r) => ['accepted', 'partially_accepted'].includes(r.status))
    .reduce((s, r) => s + (r.totalAmount || 0), 0);

  // Monthly revenue aggregation
  const monthMap = {};
  for (const ord of orders.filter((o) => o.status !== 'rejected')) {
    const m = new Date(ord.createdAt).toISOString().slice(0, 7);
    monthMap[m] = (monthMap[m] || 0) + (ord.finalTotal || 0);
  }
  for (const r of requests.filter((x) => ['accepted', 'partially_accepted'].includes(x.status))) {
    const m = new Date(r.createdAt).toISOString().slice(0, 7);
    monthMap[m] = (monthMap[m] || 0) + (r.totalAmount || 0);
  }
  const monthlyRevenue = Object.entries(monthMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, revenue]) => ({ month, revenue: Number(revenue.toFixed(2)) }));

  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    data: {
      company,
      stats: {
        totalProducts,
        totalStock,
        pendingRequests,
        acceptedRequests,
        rejectedRequests,
        totalOrders,
        completedOrders,
        orderRevenue: Number(orderRevenue.toFixed(2)),
        materialSupplyRevenue: Number(materialSupplyRevenue.toFixed(2)),
        totalRevenue: Number((orderRevenue + materialSupplyRevenue).toFixed(2)),
      },
      monthlyRevenue,
    },
  });
});

const updateOwnCompanyProfile = asyncHandler(async (req, res) => {
  const allowedFields = ['name', 'address', 'phone', 'gstNumber', 'description', 'logo', 'preferredLanguage'];
  const updates = {};
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  }

  const company = await Company.findByIdAndUpdate(req.user.id, updates, { new: true, runValidators: true }).lean();
  if (!company) throw new AppError(404, 'NOT_FOUND');

  return sendSuccess(res, req, {
    messageCode: 'COMPANY_UPDATED',
    data: company,
  });
});

const createCompanyProduct = asyncHandler(async (req, res) => {
  const companyId = req.user.role === 'super_admin' && req.body.companyId ? req.body.companyId : req.user.id;
  const activeLang = req.lang || 'en';
  const {
    sku,
    name,
    nameEn,
    nameTa,
    description,
    descriptionEn,
    descriptionTa,
    category,
    categoryTa,
    clusterId,
    unit,
    price,
    stockQuantity,
    image,
    isRawMaterial,
  } = req.body;

  const [namePair, descPair, catPair] = await Promise.all([
    resolveBilingualPair({ enValue: nameEn, taValue: nameTa, singleValue: name, activeLang }),
    resolveBilingualPair({ enValue: descriptionEn, taValue: descriptionTa, singleValue: description, activeLang }),
    resolveBilingualPair({ enValue: category, taValue: categoryTa, activeLang }),
  ]);

  const translationStatus =
    namePair.translationStatus === 'pending' || descPair.translationStatus === 'pending'
      ? 'pending'
      : 'completed';

  const product = await CompanyProduct.create({
    companyId,
    clusterId: clusterId || null,
    sku: sku || '',
    nameEn: namePair.en,
    nameTa: namePair.ta,
    descriptionEn: descPair.en,
    descriptionTa: descPair.ta,
    category: catPair.en || category,
    categoryTa: catPair.ta || category,
    unit: unit || 'kg',
    price,
    stockQuantity: stockQuantity ?? 0,
    image: image || '',
    isRawMaterial: isRawMaterial !== undefined ? Boolean(isRawMaterial) : true,
    translationStatus,
  });

  return sendSuccess(res, req, {
    statusCode: 201,
    messageCode: 'COMPANY_PRODUCT_CREATED',
    data: product,
  });
});

const listOwnCompanyProducts = asyncHandler(async (req, res) => {
  const { page, limit, skip, search, sort } = parsePagination(req.query);
  const companyId = req.user.role === 'super_admin' && req.query.companyId ? req.query.companyId : req.user.id;

  const filter = {
    companyId,
    isActive: true,
    ...buildSearchFilter(search, ['nameEn', 'nameTa', 'category', 'sku']),
  };

  const [products, total] = await Promise.all([
    CompanyProduct.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    CompanyProduct.countDocuments(filter),
  ]);

  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    data: products,
    meta: paginationMeta(total, page, limit),
  });
});

const updateCompanyProduct = asyncHandler(async (req, res) => {
  const filter = { _id: req.params.productId };
  if (req.user.role !== 'super_admin') {
    filter.companyId = req.user.id;
  }

  const activeLang = req.lang || 'en';
  const updates = {};
  const directFields = ['sku', 'clusterId', 'unit', 'price', 'stockQuantity', 'image', 'isRawMaterial', 'isActive'];
  for (const field of directFields) {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  }

  if (req.body.name !== undefined || req.body.nameEn !== undefined || req.body.nameTa !== undefined) {
    const namePair = await resolveBilingualPair({
      enValue: req.body.nameEn,
      taValue: req.body.nameTa,
      singleValue: req.body.name,
      activeLang,
    });
    if (namePair.en) updates.nameEn = namePair.en;
    if (namePair.ta) updates.nameTa = namePair.ta;
    updates.translationStatus = namePair.translationStatus;
  }

  if (
    req.body.description !== undefined ||
    req.body.descriptionEn !== undefined ||
    req.body.descriptionTa !== undefined
  ) {
    const descPair = await resolveBilingualPair({
      enValue: req.body.descriptionEn,
      taValue: req.body.descriptionTa,
      singleValue: req.body.description,
      activeLang,
    });
    updates.descriptionEn = descPair.en;
    updates.descriptionTa = descPair.ta;
  }

  if (req.body.category !== undefined) {
    const catPair = await resolveBilingualPair({ enValue: req.body.category, taValue: req.body.categoryTa, activeLang });
    updates.category = catPair.en || req.body.category;
    updates.categoryTa = catPair.ta || req.body.category;
  }

  const product = await CompanyProduct.findOneAndUpdate(filter, updates, {
    new: true,
    runValidators: true,
  });

  if (!product) {
    throw new AppError(404, 'NOT_FOUND');
  }

  return sendSuccess(res, req, {
    messageCode: 'COMPANY_PRODUCT_UPDATED',
    data: product,
  });
});

const deleteCompanyProduct = asyncHandler(async (req, res) => {
  const filter = { _id: req.params.productId };
  if (req.user.role !== 'super_admin') {
    filter.companyId = req.user.id;
  }

  const product = await CompanyProduct.findOneAndUpdate(filter, { isActive: false }, { new: true });
  if (!product) throw new AppError(404, 'NOT_FOUND');

  return sendSuccess(res, req, {
    messageCode: 'COMPANY_PRODUCT_DELETED',
    data: { id: product._id },
  });
});

module.exports = {
  listCompanies,
  getCompanyProfileWithProducts,
  getOwnCompanyProfile,
  getCompanyDashboard,
  updateOwnCompanyProfile,
  createCompanyProduct,
  listOwnCompanyProducts,
  updateCompanyProduct,
  deleteCompanyProduct,
};
