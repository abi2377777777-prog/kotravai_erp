const axios = require('axios');
const Company = require('../models/Company');
const CompanyProduct = require('../models/CompanyProduct');
const Customer = require('../models/Customer');
const CustomerOrder = require('../models/CustomerOrder');
const { getClusterConfig, CLUSTER_IDS } = require('../config/clusters');
const { generateCode } = require('../models/Counter');
const { paymentService } = require('../services/paymentService');
const { createAndEmitNotification } = require('../services/notificationService');
const { resolveBilingualPair } = require('../services/translationService');
const { runInTransaction } = require('../utils/transaction');
const { AppError, asyncHandler } = require('../utils/errors');
const { sendSuccess } = require('../utils/i18n');
const { parsePagination, buildSearchFilter, paginationMeta } = require('../utils/pagination');

const ALLOWED_TRANSITIONS = {
  accepted: ['in_production'],
  in_production: ['ready'],
  ready: ['out_for_delivery', 'delivered'],
  out_for_delivery: ['delivered'],
};

const PROGRESS_BY_STATUS = {
  placed: 0,
  accepted: 15,
  in_production: 55,
  ready: 80,
  out_for_delivery: 92,
  delivered: 100,
  rejected: 0,
};

function inferClusterIdFromProduct(product) {
  if (product.clusterId && CLUSTER_IDS.includes(product.clusterId)) {
    return product.clusterId;
  }
  const cat = `${product.category || ''} ${product.nameEn || ''}`.toLowerCase();
  if (cat.includes('weav') || cat.includes('saree') || cat.includes('yarn') || cat.includes('towel') || cat.includes('bedsheet') || cat.includes('fabric')) {
    return 'weaving';
  }
  if (cat.includes('food') || cat.includes('millet') || cat.includes('pickle') || cat.includes('snack') || cat.includes('spice') || cat.includes('flour')) {
    return 'foods';
  }
  if (cat.includes('wood') || cat.includes('timber') || cat.includes('neem') || cat.includes('teak') || cat.includes('furniture') || cat.includes('toy')) {
    return 'woodworks';
  }
  return 'pottery';
}

async function buildOrderPricing(companyId, items) {
  const company = await Company.findById(companyId).lean();
  if (!company || !company.isActive) {
    throw new AppError(404, 'NOT_FOUND', null, 'Company not found');
  }

  let estimatedTotal = 0;
  const pricedItems = [];

  for (const reqItem of items) {
    const product = await CompanyProduct.findOne({
      _id: reqItem.productId,
      companyId: company._id,
      isActive: true,
    }).lean();

    if (!product) {
      throw new AppError(404, 'NOT_FOUND', { productId: reqItem.productId });
    }

    const quantity = Number(reqItem.quantity);
    if (product.stockQuantity < quantity) {
      throw new AppError(409, 'INSUFFICIENT_COMPANY_STOCK', {
        productId: product._id,
        nameEn: product.nameEn,
        available: product.stockQuantity,
        requested: quantity,
      });
    }

    const lineTotal = Number((product.price * quantity).toFixed(2));
    estimatedTotal += lineTotal;
    const itemClusterId = inferClusterIdFromProduct(product);

    pricedItems.push({
      productId: product._id,
      clusterId: itemClusterId,
      nameEn: product.nameEn,
      nameTa: product.nameTa,
      descriptionEn: product.descriptionEn || '',
      descriptionTa: product.descriptionTa || '',
      image: product.image || '',
      unit: product.unit,
      quantity,
      unitPrice: product.price,
      lineTotal,
      availableStock: product.stockQuantity,
    });
  }

  const primaryClusterId = pricedItems[0]?.clusterId || 'pottery';
  const clusterCfg = getClusterConfig(primaryClusterId);

  return {
    company,
    pricedItems,
    primaryClusterId,
    clusterCfg,
    estimatedTotal: Number(estimatedTotal.toFixed(2)),
  };
}

const listCatalog = asyncHandler(async (req, res) => {
  const { page, limit, skip, search, sort } = parsePagination(req.query);
  const filter = {
    isActive: true,
    ...buildSearchFilter(search, ['nameEn', 'nameTa', 'category', 'descriptionEn', 'descriptionTa']),
  };
  if (req.query.companyId) filter.companyId = req.query.companyId;
  if (req.query.clusterId) filter.clusterId = req.query.clusterId;
  if (req.query.isRawMaterial === 'false') filter.isRawMaterial = false;
  if (req.query.isRawMaterial === 'true') filter.isRawMaterial = true;

  const [products, total] = await Promise.all([
    CompanyProduct.find(filter)
      .populate('companyId', 'companyCode name address phone logo')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    CompanyProduct.countDocuments(filter),
  ]);

  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    data: products,
    meta: paginationMeta(total, page, limit),
  });
});

const estimateOrder = asyncHandler(async (req, res) => {
  const { companyId, items } = req.body;
  const { company, pricedItems, primaryClusterId, clusterCfg, estimatedTotal } = await buildOrderPricing(
    companyId,
    items
  );

  return sendSuccess(res, req, {
    messageCode: 'ORDER_ESTIMATE_READY',
    data: {
      company: { id: company._id, companyCode: company.companyCode, name: company.name },
      cluster: {
        id: primaryClusterId,
        nameEn: clusterCfg?.nameEn || primaryClusterId,
        nameTa: clusterCfg?.nameTa || primaryClusterId,
      },
      items: pricedItems,
      estimatedTotal,
      currency: 'INR',
    },
  });
});

const placeOrder = asyncHandler(async (req, res) => {
  const { companyId, items, shippingAddress, notes, expectedDeliveryDate } = req.body;
  const { company, pricedItems, primaryClusterId, clusterCfg, estimatedTotal } = await buildOrderPricing(
    companyId,
    items
  );

  const customerDoc = await Customer.findById(req.user.id);
  const resolvedAddress = (shippingAddress || customerDoc?.address || '').trim();
  if (!resolvedAddress) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      { field: 'shippingAddress' },
      'Delivery address is required.',
      'டெலிவரி முகவரி தேவை.'
    );
  }

  // Save delivery address on customer profile if none saved yet
  if (customerDoc && !customerDoc.address) {
    customerDoc.address = resolvedAddress;
    await customerDoc.save();
  }

  const notesPair = await resolveBilingualPair({ singleValue: notes || '', activeLang: req.lang || 'en' });
  const orderCode = await generateCode('customer_order_code', 'ORD-', 5);
  const paymentResult = await paymentService.processPayment({
    amount: estimatedTotal,
    entityType: 'CustomerOrder',
    entityId: orderCode,
  });

  const expectedDate = expectedDeliveryDate
    ? new Date(expectedDeliveryDate)
    : new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);

  const order = await CustomerOrder.create({
    orderCode,
    customerId: req.user.id,
    companyId: company._id,
    clusterId: primaryClusterId,
    clusterNameEn: clusterCfg?.nameEn || primaryClusterId,
    clusterNameTa: clusterCfg?.nameTa || primaryClusterId,
    items: pricedItems.map(({ availableStock, ...rest }) => rest),
    estimatedTotal,
    finalTotal: estimatedTotal,
    status: 'placed',
    productionProgress: 0,
    expectedDeliveryDate: expectedDate,
    shippingAddress: resolvedAddress,
    notes: notesPair.en,
    notesTa: notesPair.ta,
    translationStatus: notesPair.translationStatus,
    paymentStatus: paymentResult.paymentStatus,
    paymentMeta: {
      provider: paymentResult.provider,
      referenceId: paymentResult.referenceId,
      recordedAt: paymentResult.recordedAt,
    },
    statusHistory: [
      {
        status: 'placed',
        note: 'Order placed by customer — awaiting artisan cluster acceptance',
        noteTa: 'வாடிக்கையாளர் ஆர்டர் பதிவு செய்யப்பட்டது — கைவினைக் கிளஸ்டர் ஏற்புக்காக காத்திருக்கிறது',
        changedByRole: 'customer',
        changedAt: new Date(),
      },
    ],
  });

  // Notify BOTH the target Artisan Cluster AND the Company in real time
  await Promise.all([
    createAndEmitNotification({
      recipientType: 'cluster_user',
      clusterId: primaryClusterId,
      messageCode: 'ORDER_PLACED',
      messages: {
        en: `New customer order ${orderCode} routed to ${clusterCfg?.nameEn || primaryClusterId} cluster (₹${estimatedTotal}).`,
        ta: `புதிய வாடிக்கையாளர் ஆர்டர் ${orderCode} (${clusterCfg?.nameTa || primaryClusterId}) கிளஸ்டருக்கு வந்துள்ளது (₹${estimatedTotal}).`,
      },
      category: 'customer_order',
      relatedEntityType: 'CustomerOrder',
      relatedEntityId: order._id,
      metadata: { orderCode, clusterId: primaryClusterId, estimatedTotal },
    }),
    createAndEmitNotification({
      recipientType: 'company',
      recipientId: company._id,
      messageCode: 'ORDER_PLACED',
      messages: {
        en: `New customer order ${orderCode} received (₹${estimatedTotal}).`,
        ta: `புதிய வாடிக்கையாளர் ஆர்டர் ${orderCode} பெறப்பட்டது (₹${estimatedTotal}).`,
      },
      category: 'customer_order',
      relatedEntityType: 'CustomerOrder',
      relatedEntityId: order._id,
      metadata: { orderCode, clusterId: primaryClusterId, estimatedTotal },
    }),
  ]);

  return sendSuccess(res, req, {
    statusCode: 201,
    messageCode: 'ORDER_PLACED',
    data: order,
  });
});

const listOrders = asyncHandler(async (req, res) => {
  const { page, limit, skip, search, sort } = parsePagination(req.query);
  const filter = {
    ...buildSearchFilter(search, ['orderCode', 'shippingAddress', 'items.nameEn', 'items.nameTa']),
  };

  if (req.user.role === 'customer') {
    filter.customerId = req.user.id;
  } else if (req.user.role === 'company') {
    filter.companyId = req.user.id;
  } else if (req.user.role === 'cluster_user') {
    filter.clusterId = req.clusterId || req.user.clusterId;
  } else if (req.user.role === 'super_admin') {
    if (req.query.companyId) filter.companyId = req.query.companyId;
    if (req.query.customerId) filter.customerId = req.query.customerId;
    if (req.query.clusterId || req.clusterId) filter.clusterId = req.query.clusterId || req.clusterId;
  }

  if (req.query.status) {
    filter.status = req.query.status;
  }

  const [orders, total] = await Promise.all([
    CustomerOrder.find(filter)
      .populate('companyId', 'companyCode name phone logo')
      .populate('customerId', 'name email phone address')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    CustomerOrder.countDocuments(filter),
  ]);

  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    data: orders,
    meta: paginationMeta(total, page, limit),
  });
});

const getOrderById = asyncHandler(async (req, res) => {
  const order = await CustomerOrder.findById(req.params.id)
    .populate('companyId', 'companyCode name email phone address logo')
    .populate('customerId', 'name email phone address')
    .lean();

  if (!order) throw new AppError(404, 'NOT_FOUND');

  if (req.user.role === 'customer' && String(order.customerId._id) !== req.user.id) {
    throw new AppError(403, 'FORBIDDEN');
  }
  if (req.user.role === 'company' && String(order.companyId._id) !== req.user.id) {
    throw new AppError(403, 'FORBIDDEN');
  }
  if (req.user.role === 'cluster_user' && order.clusterId !== req.user.clusterId) {
    throw new AppError(403, 'FORBIDDEN');
  }

  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    data: order,
  });
});

const respondToOrder = asyncHandler(async (req, res) => {
  const { action, rejectionReason } = req.body;
  const orderId = req.params.id;
  const actorRole = req.user.role;

  if (action === 'reject') {
    const order = await CustomerOrder.findById(orderId);
    if (!order) throw new AppError(404, 'NOT_FOUND');
    if (actorRole === 'company' && String(order.companyId) !== req.user.id) {
      throw new AppError(403, 'FORBIDDEN');
    }
    if (actorRole === 'cluster_user' && order.clusterId !== req.user.clusterId) {
      throw new AppError(403, 'FORBIDDEN');
    }
    if (order.status !== 'placed') {
      throw new AppError(409, 'INVALID_ORDER_TRANSITION');
    }

    const reasonPair = await resolveBilingualPair({
      singleValue: rejectionReason || 'Rejected by artisan cluster',
      activeLang: req.lang || 'en',
    });

    order.status = 'rejected';
    order.productionProgress = 0;
    order.rejectionReason = reasonPair.en;
    order.rejectionReasonTa = reasonPair.ta;
    order.statusHistory.push({
      status: 'rejected',
      note: reasonPair.en,
      noteTa: reasonPair.ta,
      changedByRole: actorRole,
      changedAt: new Date(),
    });
    await order.save();

    await createAndEmitNotification({
      recipientType: 'customer',
      recipientId: order.customerId,
      messageCode: 'ORDER_REJECTED',
      messages: {
        en: `Order ${order.orderCode} was rejected: ${order.rejectionReason}`,
        ta: `ஆர்டர் ${order.orderCode} நிராகரிக்கப்பட்டது: ${order.rejectionReasonTa || order.rejectionReason}`,
      },
      category: 'customer_order',
      relatedEntityType: 'CustomerOrder',
      relatedEntityId: order._id,
      metadata: { orderCode: order.orderCode, status: 'rejected' },
    });

    return sendSuccess(res, req, {
      messageCode: 'ORDER_REJECTED',
      data: order,
    });
  }

  // ACCEPT ORDER -> Deduct stock atomically inside MongoDB transaction
  const acceptedOrder = await runInTransaction(async (session) => {
    const order = await CustomerOrder.findById(orderId).session(session);
    if (!order) throw new AppError(404, 'NOT_FOUND');
    if (actorRole === 'company' && String(order.companyId) !== req.user.id) {
      throw new AppError(403, 'FORBIDDEN');
    }
    if (actorRole === 'cluster_user' && order.clusterId !== req.user.clusterId) {
      throw new AppError(403, 'FORBIDDEN');
    }
    if (order.status !== 'placed') {
      throw new AppError(409, 'INVALID_ORDER_TRANSITION');
    }

    for (const item of order.items) {
      const deducted = await CompanyProduct.findOneAndUpdate(
        { _id: item.productId, companyId: order.companyId, stockQuantity: { $gte: item.quantity } },
        { $inc: { stockQuantity: -item.quantity } },
        { new: true, session }
      );
      if (!deducted) {
        throw new AppError(409, 'INSUFFICIENT_COMPANY_STOCK', {
          productId: item.productId,
          nameEn: item.nameEn,
          requested: item.quantity,
        });
      }
    }

    order.status = 'accepted';
    order.productionProgress = PROGRESS_BY_STATUS.accepted;
    order.statusHistory.push({
      status: 'accepted',
      note: `Order accepted by ${order.clusterNameEn || 'artisan cluster'}`,
      noteTa: `${order.clusterNameTa || 'கைவினைக் கிளஸ்டர்'} ஆர்டரை ஏற்றுக்கொண்டது`,
      changedByRole: actorRole,
      changedAt: new Date(),
    });
    await order.save({ session });
    return order;
  });

  await Promise.all([
    createAndEmitNotification({
      recipientType: 'customer',
      recipientId: acceptedOrder.customerId,
      messageCode: 'ORDER_ACCEPTED',
      messages: {
        en: `Order ${acceptedOrder.orderCode} has been accepted by ${acceptedOrder.clusterNameEn || 'the artisan cluster'}.`,
        ta: `ஆர்டர் ${acceptedOrder.orderCode} ${acceptedOrder.clusterNameTa || 'கைவினைக் கிளஸ்டரால்'} ஏற்கப்பட்டது.`,
      },
      category: 'customer_order',
      relatedEntityType: 'CustomerOrder',
      relatedEntityId: acceptedOrder._id,
      metadata: { orderCode: acceptedOrder.orderCode, status: 'accepted' },
    }),
    createAndEmitNotification({
      recipientType: 'cluster_user',
      clusterId: acceptedOrder.clusterId,
      messageCode: 'ORDER_ACCEPTED',
      messages: {
        en: `Order ${acceptedOrder.orderCode} accepted and queued for production.`,
        ta: `ஆர்டர் ${acceptedOrder.orderCode} ஏற்கப்பட்டு உற்பத்திக்கு மாற்றப்பட்டது.`,
      },
      category: 'customer_order',
      relatedEntityType: 'CustomerOrder',
      relatedEntityId: acceptedOrder._id,
      metadata: { orderCode: acceptedOrder.orderCode, status: 'accepted' },
    }),
  ]);

  return sendSuccess(res, req, {
    messageCode: 'ORDER_ACCEPTED',
    data: acceptedOrder,
  });
});

const updateOrderStatus = asyncHandler(async (req, res) => {
  const { status, note, productionProgress } = req.body;
  const order = await CustomerOrder.findById(req.params.id);
  if (!order) throw new AppError(404, 'NOT_FOUND');

  if (req.user.role === 'company' && String(order.companyId) !== req.user.id) {
    throw new AppError(403, 'FORBIDDEN');
  }
  if (req.user.role === 'cluster_user' && order.clusterId !== req.user.clusterId) {
    throw new AppError(403, 'FORBIDDEN');
  }

  const allowedNext = ALLOWED_TRANSITIONS[order.status] || [];
  if (!allowedNext.includes(status)) {
    throw new AppError(400, 'INVALID_ORDER_TRANSITION', {
      currentStatus: order.status,
      requestedStatus: status,
      allowedNext,
    });
  }

  const notePair = await resolveBilingualPair({
    singleValue: note || `Order moved to ${status.replace(/_/g, ' ')}`,
    activeLang: req.lang || 'en',
  });

  order.status = status;
  order.productionProgress =
    productionProgress !== undefined ? Number(productionProgress) : PROGRESS_BY_STATUS[status] ?? order.productionProgress;
  order.statusHistory.push({
    status,
    note: notePair.en,
    noteTa: notePair.ta,
    changedByRole: req.user.role,
    changedAt: new Date(),
  });
  await order.save();

  const statusLabelsTa = {
    in_production: 'உற்பத்தியில் உள்ளது',
    ready: 'தயாராக உள்ளது',
    out_for_delivery: 'விநியோகத்திற்குப் புறப்பட்டது',
    delivered: 'வழங்கப்பட்டது (DELIVERED)',
  };

  await createAndEmitNotification({
    recipientType: 'customer',
    recipientId: order.customerId,
    messageCode: 'ORDER_STATUS_UPDATED',
    messages: {
      en: `Order ${order.orderCode} is now ${status.replace(/_/g, ' ').toUpperCase()}.`,
      ta: `ஆர்டர் ${order.orderCode} நிலை இப்போது: ${statusLabelsTa[status] || status}.`,
    },
    category: 'customer_order',
    relatedEntityType: 'CustomerOrder',
    relatedEntityId: order._id,
    metadata: { orderCode: order.orderCode, status, productionProgress: order.productionProgress },
  });

  return sendSuccess(res, req, {
    messageCode: 'ORDER_STATUS_UPDATED',
    data: order,
  });
});

const getCustomerProfile = asyncHandler(async (req, res) => {
  const customer = await Customer.findById(req.user.id).lean();
  if (!customer) throw new AppError(404, 'NOT_FOUND');

  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    data: {
      id: customer._id,
      role: 'customer',
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      address: customer.address || '',
      preferredLanguage: customer.preferredLanguage || 'en',
    },
  });
});

const updateCustomerProfile = asyncHandler(async (req, res) => {
  const { name, email, phone, address, preferredLanguage } = req.body;
  const customer = await Customer.findById(req.user.id);
  if (!customer) throw new AppError(404, 'NOT_FOUND');

  if (email !== undefined) {
    const normalizedEmail = email.toLowerCase().trim();
    if (normalizedEmail !== customer.email) {
      const exists = await Customer.findOne({ email: normalizedEmail, _id: { $ne: customer._id } });
      if (exists) throw new AppError(409, 'EMAIL_ALREADY_EXISTS');
      customer.email = normalizedEmail;
    }
  }
  if (name !== undefined) customer.name = name.trim();
  if (phone !== undefined) customer.phone = phone.trim();
  if (address !== undefined) customer.address = address.trim();
  if (preferredLanguage !== undefined) customer.preferredLanguage = preferredLanguage;

  await customer.save();

  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    extraMessages: {
      en: 'Customer profile updated successfully.',
      ta: 'வாடிக்கையாளர் சுயவிவரம் வெற்றிகரமாக புதுப்பிக்கப்பட்டது.',
    },
    data: {
      id: customer._id,
      role: 'customer',
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      address: customer.address || '',
      preferredLanguage: customer.preferredLanguage,
    },
  });
});

const changeCustomerPassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const customer = await Customer.findById(req.user.id).select('+passwordHash');
  if (!customer) throw new AppError(404, 'NOT_FOUND');

  const valid = await customer.comparePassword(currentPassword);
  if (!valid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', null, 'Current password is incorrect.', 'தற்போதைய கடவுச்சொல் தவறானது.');
  }

  customer.passwordHash = await Customer.hashPassword(newPassword);
  await customer.save();

  return sendSuccess(res, req, {
    messageCode: 'AUTH_LOGIN_SUCCESS',
    extraMessages: {
      en: 'Password updated successfully.',
      ta: 'கடவுச்சொல் வெற்றிகரமாக மாற்றப்பட்டது.',
    },
    data: { updated: true },
  });
});

const reverseGeocodeLocation = asyncHandler(async (req, res) => {
  const lat = Number(req.query.lat);
  const lon = Number(req.query.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    throw new AppError(400, 'VALIDATION_ERROR', null, 'Valid latitude and longitude are required.');
  }

  try {
    const response = await axios.get('https://nominatim.openstreetmap.org/reverse', {
      params: {
        format: 'jsonv2',
        lat,
        lon,
        addressdetails: 1,
      },
      headers: {
        'User-Agent': 'KottravaiERP/1.0 (contact@kottravai.ai)',
        'Accept-Language': req.lang === 'ta' ? 'ta,en' : 'en',
      },
      timeout: 6000,
    });

    const data = response.data || {};
    const addr = data.address || {};
    const locality = addr.city || addr.town || addr.village || addr.municipality || addr.suburb || '';
    const street = [addr.house_number, addr.road, addr.neighbourhood || addr.suburb]
      .filter(Boolean)
      .join(', ');
    const parts = [street, locality, addr.state_district, addr.state, addr.postcode].filter(Boolean);
    const formattedAddress = parts.length > 0 ? Array.from(new Set(parts)).join(', ') : data.display_name || '';

    return sendSuccess(res, req, {
      messageCode: 'PROFILE_FETCHED',
      data: {
        formattedAddress,
        locality,
        state: addr.state || '',
        postcode: addr.postcode || '',
        displayName: data.display_name || formattedAddress,
      },
    });
  } catch (err) {
    throw new AppError(
      502,
      'INTERNAL_ERROR',
      { upstream: err.message },
      'Unable to reverse-geocode coordinates automatically. Please enter your address manually.',
      'இருப்பிடத்தை தானாக கண்டறிய முடியவில்லை. உங்கள் முகவரியை கைமுறையாக உள்ளிடவும்.'
    );
  }
});

module.exports = {
  listCatalog,
  estimateOrder,
  placeOrder,
  listOrders,
  getOrderById,
  respondToOrder,
  updateOrderStatus,
  getCustomerProfile,
  updateCustomerProfile,
  changeCustomerPassword,
  reverseGeocodeLocation,
};
