const StockItem = require('../models/StockItem');
const Employee = require('../models/Employee');
const Attendance = require('../models/Attendance');
const ProductionEntry = require('../models/ProductionEntry');
const PaymentIncome = require('../models/PaymentIncome');
const CustomerOrder = require('../models/CustomerOrder');
const QualityCheck = require('../models/QualityCheck');
const LedgerEntry = require('../models/LedgerEntry');
const { getClusterConfig, getCategoryConfig } = require('../config/clusters');
const { resolveBilingualPair } = require('../services/translationService');
const { createAndEmitNotification } = require('../services/notificationService');
const { AppError, asyncHandler } = require('../utils/errors');
const { sendSuccess } = require('../utils/i18n');
const { parsePagination, buildSearchFilter, paginationMeta } = require('../utils/pagination');

const getClusterMetadata = asyncHandler(async (req, res) => {
  const clusterConfig = getClusterConfig(req.clusterId);
  if (!clusterConfig) throw new AppError(400, 'CLUSTER_REQUIRED');
  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    data: clusterConfig,
  });
});

const getClusterDashboard = asyncHandler(async (req, res) => {
  const clusterId = req.clusterId;
  const today = new Date().toISOString().slice(0, 10);

  const [
    totalEmployees,
    todayAttendanceDocs,
    stockItems,
    productionEntries,
    payments,
    orders,
    qualityChecks,
  ] = await Promise.all([
    Employee.countDocuments({ clusterId, isActive: true }),
    Attendance.find({ clusterId, date: today }).lean(),
    StockItem.find({ clusterId }).lean(),
    ProductionEntry.find({ clusterId }).sort({ productionDate: -1 }).lean(),
    PaymentIncome.find({ clusterId }).sort({ entryDate: -1 }).lean(),
    CustomerOrder.find({ clusterId }).lean(),
    QualityCheck.find({ clusterId }).lean(),
  ]);

  const presentToday = todayAttendanceDocs.filter((a) => a.fnPresent && a.anPresent).length;
  const halfDayToday = todayAttendanceDocs.filter((a) => a.fnPresent !== a.anPresent).length;
  const absentToday = Math.max(0, totalEmployees - presentToday - halfDayToday);

  const lowStockItems = stockItems.filter(
    (s) => !s.isLoadResource && s.quantity !== null && s.quantity < 20
  );

  const rawMaterialCost = stockItems
    .filter((s) => !s.isLoadResource)
    .reduce((acc, s) => acc + (s.totalCost || 0), 0);
  const loadResourceCost = stockItems
    .filter((s) => s.isLoadResource)
    .reduce((acc, s) => acc + (s.totalCost || 0), 0);

  const productsManufactured = productionEntries.reduce((a, p) => a + (p.quantityProduced || 0), 0);
  const productsSold = productionEntries.reduce((a, p) => a + (p.quantitySold || 0), 0);
  const prodRevenue = productionEntries.reduce((a, p) => a + (p.totalRevenue || 0), 0);

  const recordedIncome = payments
    .filter((p) => p.entryKind === 'income')
    .reduce((a, p) => a + (p.amount || 0), 0);
  const wageCost = payments
    .filter((p) => p.entryKind === 'wage_payment')
    .reduce((a, p) => a + (p.amount || 0), 0);

  const totalIncome = Number(Math.max(recordedIncome, prodRevenue).toFixed(2));
  const totalExpenditure = Number((rawMaterialCost + loadResourceCost + wageCost).toFixed(2));
  const netProfitLoss = Number((totalIncome - totalExpenditure).toFixed(2));

  const pendingOrders = orders.filter((o) =>
    ['placed', 'accepted', 'in_production', 'ready', 'out_for_delivery'].includes(o.status)
  ).length;
  const completedOrders = orders.filter((o) => o.status === 'delivered').length;

  const totalChecked = qualityChecks.reduce((a, q) => a + (q.totalChecked || 0), 0);
  const totalDefects = qualityChecks.reduce((a, q) => a + (q.defectCount || 0), 0);
  const defectRatePercent = totalChecked > 0 ? Number(((totalDefects / totalChecked) * 100).toFixed(2)) : 0;

  // Monthly performance series (Income vs Expenditure)
  const monthlyMap = {};
  for (const p of payments) {
    const m = new Date(p.entryDate).toISOString().slice(0, 7);
    if (!monthlyMap[m]) monthlyMap[m] = { month: m, income: 0, expenditure: 0 };
    if (p.entryKind === 'income') monthlyMap[m].income += p.amount || 0;
    else monthlyMap[m].expenditure += p.amount || 0;
  }
  for (const s of stockItems) {
    const m = new Date(s.createdAt).toISOString().slice(0, 7);
    if (!monthlyMap[m]) monthlyMap[m] = { month: m, income: 0, expenditure: 0 };
    monthlyMap[m].expenditure += s.totalCost || 0;
  }
  const monthlyPerformance = Object.values(monthlyMap)
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((x) => ({
      month: x.month,
      income: Number(x.income.toFixed(2)),
      expenditure: Number(x.expenditure.toFixed(2)),
    }));

  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    data: {
      clusterId,
      totalEmployees,
      todayAttendance: {
        date: today,
        loggedCount: todayAttendanceDocs.length,
        present: presentToday,
        halfDay: halfDayToday,
        absent: absentToday,
      },
      totalResources: stockItems.length,
      lowStockCount: lowStockItems.length,
      lowStockItems,
      productsManufactured,
      productsSold,
      pendingOrders,
      completedOrders,
      totalIncome,
      totalExpenditure,
      netProfitLoss,
      defectRatePercent,
      monthlyPerformance,
    },
  });
});

const addOrUpdateStockItem = asyncHandler(async (req, res) => {
  const clusterId = req.clusterId;
  const clusterConfig = getClusterConfig(clusterId);
  const activeLang = req.lang || 'en';
  const {
    categoryKey,
    name,
    nameEn,
    nameTa,
    quantity,
    loadCount,
    unit,
    unitPrice,
    totalCost,
    batchNumber,
    manufactureDate,
    expiryDate,
    notes,
  } = req.body;

  const catConfig = getCategoryConfig(clusterId, categoryKey);
  if (!catConfig) {
    throw new AppError(400, 'INVALID_CLUSTER_CATEGORY', {
      clusterId,
      categoryKey,
      allowedCategories: clusterConfig.categories.map((c) => c.key),
    });
  }

  const isLoad = Boolean(catConfig.isLoadResource);

  if (clusterConfig.supportsBatchAndExpiry && catConfig.trackBatchExpiry) {
    if (!batchNumber || !manufactureDate || !expiryDate) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        { required: ['batchNumber', 'manufactureDate', 'expiryDate'] },
        'Foods cluster raw ingredients and packaging require batchNumber, manufactureDate, and expiryDate'
      );
    }
  }

  const [namePair, notesPair] = await Promise.all([
    resolveBilingualPair({ enValue: nameEn, taValue: nameTa, singleValue: name, activeLang }),
    resolveBilingualPair({ singleValue: notes || '', activeLang }),
  ]);

  let computedQty = null;
  let computedUnitPrice = Number(unitPrice || 0);
  let computedTotal = 0;

  if (isLoad) {
    const loads = Number(loadCount || 1);
    computedTotal = totalCost !== undefined ? Number(totalCost) : Number((loads * computedUnitPrice).toFixed(2));
  } else {
    computedQty = Number(quantity ?? 0);
    computedTotal =
      totalCost !== undefined ? Number(totalCost) : Number((computedQty * computedUnitPrice).toFixed(2));
    if (!computedUnitPrice && computedQty > 0 && computedTotal > 0) {
      computedUnitPrice = Number((computedTotal / computedQty).toFixed(2));
    }
  }

  const item = await StockItem.create({
    clusterId,
    categoryKey,
    nameEn: namePair.en,
    nameTa: namePair.ta,
    isLoadResource: isLoad,
    quantity: computedQty,
    loadCount: isLoad ? Number(loadCount || 1) : 1,
    unit: unit || catConfig.defaultUnit,
    unitPrice: computedUnitPrice,
    totalCost: computedTotal,
    batchNumber: batchNumber || '',
    manufactureDate: manufactureDate ? new Date(manufactureDate) : null,
    expiryDate: expiryDate ? new Date(expiryDate) : null,
    notes: notesPair.en,
    notesTa: notesPair.ta,
    translationStatus: namePair.translationStatus,
    lastUpdatedBy: req.user.id,
  });

  if (!isLoad && computedQty !== null && computedQty < 20) {
    await createAndEmitNotification({
      recipientType: 'cluster_user',
      clusterId,
      messageCode: 'LOW_STOCK_ALERT',
      messages: {
        en: `Low stock alert: ${namePair.en} has only ${computedQty} ${item.unit} remaining.`,
        ta: `குறைந்த சரக்கு எச்சரிக்கை: ${namePair.ta} அளவு ${computedQty} ${item.unit} மட்டுமே உள்ளது.`,
      },
      category: 'erp_alert',
      relatedEntityType: 'StockItem',
      relatedEntityId: item._id,
    });
  }

  return sendSuccess(res, req, {
    statusCode: 201,
    messageCode: 'STOCK_ITEM_SAVED',
    data: item,
  });
});

const listClusterStock = asyncHandler(async (req, res) => {
  const clusterId = req.clusterId;
  const clusterConfig = getClusterConfig(clusterId);
  const { page, limit, skip, search, sort } = parsePagination(req.query);

  const filter = {
    clusterId,
    ...buildSearchFilter(search, ['nameEn', 'nameTa', 'categoryKey', 'batchNumber']),
  };
  if (req.query.categoryKey) {
    filter.categoryKey = req.query.categoryKey;
  }

  const [items, total, allClusterStock, prodAgg] = await Promise.all([
    StockItem.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    StockItem.countDocuments(filter),
    StockItem.find({ clusterId }).lean(),
    ProductionEntry.aggregate([
      { $match: { clusterId } },
      { $group: { _id: null, totalProduced: { $sum: '$quantityProduced' } } },
    ]),
  ]);

  const groupedByCategory = {};
  for (const cat of clusterConfig.categories) {
    groupedByCategory[cat.key] = {
      categoryKey: cat.key,
      nameEn: cat.nameEn,
      nameTa: cat.nameTa,
      isLoadResource: cat.isLoadResource,
      totalCost: 0,
      itemsCount: 0,
      items: [],
    };
  }

  let grandTotalCost = 0;
  let materialCost = 0;
  let loadCost = 0;

  for (const stock of allClusterStock) {
    grandTotalCost += stock.totalCost || 0;
    if (stock.isLoadResource) loadCost += stock.totalCost || 0;
    else materialCost += stock.totalCost || 0;

    if (!groupedByCategory[stock.categoryKey]) {
      groupedByCategory[stock.categoryKey] = {
        categoryKey: stock.categoryKey,
        nameEn: stock.categoryKey,
        nameTa: stock.categoryKey,
        isLoadResource: stock.isLoadResource,
        totalCost: 0,
        itemsCount: 0,
        items: [],
      };
    }
    groupedByCategory[stock.categoryKey].totalCost = Number(
      (groupedByCategory[stock.categoryKey].totalCost + (stock.totalCost || 0)).toFixed(2)
    );
    groupedByCategory[stock.categoryKey].itemsCount += 1;
    groupedByCategory[stock.categoryKey].items.push(stock);
  }

  const totalProducedUnits =
    Number(req.query.outputUnits || 0) || prodAgg[0]?.totalProduced || 0;
  const costPerUnit =
    totalProducedUnits > 0 ? Number((grandTotalCost / totalProducedUnits).toFixed(2)) : 0;

  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    data: {
      cluster: {
        id: clusterConfig.id,
        nameEn: clusterConfig.nameEn,
        nameTa: clusterConfig.nameTa,
        defaultOutputUnit: clusterConfig.defaultOutputUnit,
      },
      items,
      groupedByCategory: Object.values(groupedByCategory),
      summary: {
        grandTotalCost: Number(grandTotalCost.toFixed(2)),
        materialCost: Number(materialCost.toFixed(2)),
        loadCost: Number(loadCost.toFixed(2)),
        totalProducedUnits,
        costPerUnit,
      },
    },
    meta: paginationMeta(total, page, limit),
  });
});

const listClusterLedger = asyncHandler(async (req, res) => {
  const { page, limit, skip, search, sort } = parsePagination(req.query);
  const filter = {
    clusterId: req.clusterId,
    ...buildSearchFilter(search, ['descriptionEn', 'descriptionTa', 'companyName']),
  };
  if (req.query.entryType) filter.entryType = req.query.entryType;

  const [entries, total] = await Promise.all([
    LedgerEntry.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    LedgerEntry.countDocuments(filter),
  ]);

  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    data: entries,
    meta: paginationMeta(total, page, limit),
  });
});

module.exports = {
  getClusterMetadata,
  getClusterDashboard,
  addOrUpdateStockItem,
  listClusterStock,
  listClusterLedger,
};
