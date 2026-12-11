const ProductionEntry = require('../models/ProductionEntry');
const Attendance = require('../models/Attendance');
const Employee = require('../models/Employee');
const PaymentIncome = require('../models/PaymentIncome');
const StockItem = require('../models/StockItem');
const LedgerEntry = require('../models/LedgerEntry');
const { generateCode } = require('../models/Counter');
const { resolveBilingualPair } = require('../services/translationService');
const { AppError, asyncHandler } = require('../utils/errors');
const { sendSuccess } = require('../utils/i18n');
const { parsePagination, buildSearchFilter, paginationMeta } = require('../utils/pagination');

const createProductionEntry = asyncHandler(async (req, res) => {
  const clusterId = req.clusterId;
  const activeLang = req.lang || 'en';
  const {
    batchCode,
    productName,
    productNameEn,
    productNameTa,
    unit,
    quantityProduced,
    quantitySold,
    unitSellingPrice,
    materialCostUsed,
    loadCostUsed,
    laborCostAllocated,
    productionDate,
    notes,
  } = req.body;

  const [prodNamePair, notesPair] = await Promise.all([
    resolveBilingualPair({ enValue: productNameEn, taValue: productNameTa, singleValue: productName, activeLang }),
    resolveBilingualPair({ singleValue: notes || '', activeLang }),
  ]);

  const qtyProduced = Number(quantityProduced);
  const qtySold = Number(quantitySold || 0);
  const sellPrice = Number(unitSellingPrice || 0);
  const matCost = Number(materialCostUsed || 0);
  const ldCost = Number(loadCostUsed || 0);
  const labCost = Number(laborCostAllocated || 0);

  const totalCost = matCost + ldCost + labCost;
  const costPerUnit = qtyProduced > 0 ? Number((totalCost / qtyProduced).toFixed(2)) : 0;
  const totalRevenue = Number((qtySold * sellPrice).toFixed(2));
  const code = batchCode || (await generateCode(`prod_${clusterId}`, `PRD-${clusterId.slice(0, 3).toUpperCase()}-`, 4));

  const entry = await ProductionEntry.create({
    clusterId,
    batchCode: code,
    productNameEn: prodNamePair.en,
    productNameTa: prodNamePair.ta,
    unit: unit || 'unit',
    quantityProduced: qtyProduced,
    quantitySold: qtySold,
    unitSellingPrice: sellPrice,
    materialCostUsed: matCost,
    loadCostUsed: ldCost,
    laborCostAllocated: labCost,
    costPerUnit,
    totalRevenue,
    productionDate: productionDate ? new Date(productionDate) : new Date(),
    notes: notesPair.en || notes || '',
    createdBy: req.user.id,
  });

  return sendSuccess(res, req, {
    statusCode: 201,
    messageCode: 'PRODUCTION_SAVED',
    data: entry,
  });
});

const listProductionEntries = asyncHandler(async (req, res) => {
  const { page, limit, skip, search, sort } = parsePagination(req.query);
  const filter = {
    clusterId: req.clusterId,
    ...buildSearchFilter(search, ['batchCode', 'productNameEn', 'productNameTa']),
  };

  const [entries, total] = await Promise.all([
    ProductionEntry.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    ProductionEntry.countDocuments(filter),
  ]);

  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    data: entries,
    meta: paginationMeta(total, page, limit),
  });
});

/**
 * Calculates artisan wages from Attendance + workUnits minus already paid wages.
 */
const calculateArtisanWages = asyncHandler(async (req, res) => {
  const clusterId = req.clusterId;
  const attMatch = { clusterId };
  if (req.query.startDate || req.query.endDate) {
    attMatch.date = {};
    if (req.query.startDate) attMatch.date.$gte = req.query.startDate;
    if (req.query.endDate) attMatch.date.$lte = req.query.endDate;
  }

  const [employees, attendanceAgg, paidAgg] = await Promise.all([
    Employee.find({ clusterId, isActive: true }).lean(),
    Attendance.aggregate([
      { $match: attMatch },
      {
        $group: {
          _id: '$employeeId',
          daysWorked: {
            $sum: {
              $add: [{ $cond: ['$fnPresent', 0.5, 0] }, { $cond: ['$anPresent', 0.5, 0] }],
            },
          },
          workUnits: { $sum: '$workUnits' },
          earnedWage: { $sum: '$wageEarned' },
        },
      },
    ]),
    PaymentIncome.aggregate([
      { $match: { clusterId, entryKind: 'wage_payment' } },
      {
        $group: {
          _id: '$employeeId',
          totalPaid: { $sum: '$amount' },
        },
      },
    ]),
  ]);

  const attMap = new Map(attendanceAgg.map((a) => [String(a._id), a]));
  const paidMap = new Map(paidAgg.map((p) => [String(p._id), p.totalPaid]));

  const breakdown = employees.map((emp) => {
    const att = attMap.get(String(emp._id)) || { daysWorked: 0, workUnits: 0, earnedWage: 0 };
    const totalPaid = paidMap.get(String(emp._id)) || 0;
    const earned = Number((att.earnedWage || 0).toFixed(2));
    const pendingBalance = Number(Math.max(0, earned - totalPaid).toFixed(2));

    return {
      employeeId: emp._id,
      employeeCode: emp.employeeCode,
      name: emp.name,
      dailyWage: emp.dailyWage,
      daysWorked: att.daysWorked,
      workUnits: att.workUnits,
      earnedWage: earned,
      totalPaid: Number(totalPaid.toFixed(2)),
      pendingBalance,
    };
  });

  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    data: breakdown,
  });
});

const payArtisanWage = asyncHandler(async (req, res) => {
  const clusterId = req.clusterId;
  const { employeeId, amount, periodStart, periodEnd, daysWorked, workUnits, paymentMethod, referenceNumber, notes } =
    req.body;

  const employee = await Employee.findOne({ _id: employeeId, clusterId }).lean();
  if (!employee) throw new AppError(404, 'NOT_FOUND');

  const lastWage = await PaymentIncome.findOne({ clusterId, entryKind: 'wage_payment' })
    .sort({ createdAt: -1 })
    .lean();
  const runningTotal = Number(((lastWage?.runningTotal || 0) + Number(amount)).toFixed(2));

  const payment = await PaymentIncome.create({
    clusterId,
    entryKind: 'wage_payment',
    employeeId: employee._id,
    periodStart: periodStart || '',
    periodEnd: periodEnd || '',
    daysWorked: Number(daysWorked || 0),
    workUnits: Number(workUnits || 0),
    amount: Number(amount),
    runningTotal,
    paymentMethod: paymentMethod || 'cash',
    referenceNumber: referenceNumber || '',
    notes: notes || '',
    recordedBy: req.user.id,
  });

  await LedgerEntry.create({
    clusterId,
    entryType: 'wage_payout',
    descriptionEn: `Wage payout to ${employee.name} (${employee.employeeCode})`,
    descriptionTa: `${employee.name} (${employee.employeeCode}) அவர்களுக்கு கூலி வழங்கல்`,
    amount: Number(amount),
    paymentStatus: 'paid',
    entryDate: new Date(),
  });

  return sendSuccess(res, req, {
    statusCode: 201,
    messageCode: 'WAGE_PAID',
    data: payment,
  });
});

const listWageHistory = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = parsePagination(req.query);
  const filter = { clusterId: req.clusterId, entryKind: 'wage_payment' };
  if (req.query.employeeId) filter.employeeId = req.query.employeeId;

  const [payments, total] = await Promise.all([
    PaymentIncome.find(filter)
      .populate('employeeId', 'employeeCode name skillRole')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    PaymentIncome.countDocuments(filter),
  ]);

  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    data: payments,
    meta: paginationMeta(total, page, limit),
  });
});

const addIncomeEntry = asyncHandler(async (req, res) => {
  const clusterId = req.clusterId;
  const activeLang = req.lang || 'en';
  const { source, sourceEn, sourceTa, productionEntryId, amount, paymentMethod, referenceNumber, notes, entryDate } = req.body;

  const sourcePair = await resolveBilingualPair({
    enValue: sourceEn,
    taValue: sourceTa,
    singleValue: source,
    activeLang,
  });

  const lastIncome = await PaymentIncome.findOne({ clusterId, entryKind: 'income' })
    .sort({ createdAt: -1 })
    .lean();
  const runningTotal = Number(((lastIncome?.runningTotal || 0) + Number(amount)).toFixed(2));

  const income = await PaymentIncome.create({
    clusterId,
    entryKind: 'income',
    sourceEn: sourcePair.en,
    sourceTa: sourcePair.ta,
    productionEntryId: productionEntryId || null,
    amount: Number(amount),
    runningTotal,
    paymentMethod: paymentMethod || 'bank_transfer',
    referenceNumber: referenceNumber || '',
    notes: notes || '',
    entryDate: entryDate ? new Date(entryDate) : new Date(),
    recordedBy: req.user.id,
  });

  await LedgerEntry.create({
    clusterId,
    entryType: 'income',
    descriptionEn: `Income: ${sourcePair.en}`,
    descriptionTa: `வருமானம்: ${sourcePair.ta}`,
    amount: Number(amount),
    paymentStatus: 'paid',
    entryDate: income.entryDate,
  });

  return sendSuccess(res, req, {
    statusCode: 201,
    messageCode: 'INCOME_RECORDED',
    data: income,
  });
});

const listIncomeEntries = asyncHandler(async (req, res) => {
  const { page, limit, skip, sort } = parsePagination(req.query);
  const filter = { clusterId: req.clusterId, entryKind: 'income' };

  const [entries, total, agg] = await Promise.all([
    PaymentIncome.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    PaymentIncome.countDocuments(filter),
    PaymentIncome.aggregate([
      { $match: filter },
      { $group: { _id: null, totalIncome: { $sum: '$amount' } } },
    ]),
  ]);

  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    data: {
      entries,
      runningTotal: Number((agg[0]?.totalIncome || 0).toFixed(2)),
    },
    meta: paginationMeta(total, page, limit),
  });
});

const getProfitLossSummary = asyncHandler(async (req, res) => {
  const clusterId = req.clusterId;

  const [incomeAgg, wageAgg, stockAgg, productionAgg] = await Promise.all([
    PaymentIncome.aggregate([
      { $match: { clusterId, entryKind: 'income' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    PaymentIncome.aggregate([
      { $match: { clusterId, entryKind: 'wage_payment' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    StockItem.aggregate([
      { $match: { clusterId } },
      {
        $group: {
          _id: '$isLoadResource',
          total: { $sum: '$totalCost' },
        },
      },
    ]),
    ProductionEntry.aggregate([
      { $match: { clusterId } },
      {
        $group: {
          _id: null,
          totalProduced: { $sum: '$quantityProduced' },
          totalSold: { $sum: '$quantitySold' },
          salesRevenue: { $sum: '$totalRevenue' },
        },
      },
    ]),
  ]);

  const recordedIncome = incomeAgg[0]?.total || 0;
  const productionSalesRevenue = prodVal(productionAgg[0]?.salesRevenue);
  const totalRevenue = Number(Math.max(recordedIncome, productionSalesRevenue).toFixed(2));
  const wageCost = Number((wageAgg[0]?.total || 0).toFixed(2));

  let rawMaterialCost = 0;
  let loadResourceCost = 0;
  for (const s of stockAgg) {
    if (s._id === true) loadResourceCost += s.total || 0;
    else rawMaterialCost += s.total || 0;
  }

  const totalExpenses = Number((wageCost + rawMaterialCost + loadResourceCost).toFixed(2));
  const netProfitLoss = Number((totalRevenue - totalExpenses).toFixed(2));
  const profitMarginPercent =
    totalRevenue > 0 ? Number(((netProfitLoss / totalRevenue) * 100).toFixed(2)) : 0;

  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    data: {
      clusterId,
      recordedIncome: Number(recordedIncome.toFixed(2)),
      productionSalesRevenue: Number(productionSalesRevenue.toFixed(2)),
      totalRevenue,
      expenses: {
        rawMaterialCost: Number(rawMaterialCost.toFixed(2)),
        loadResourceCost: Number(loadResourceCost.toFixed(2)),
        wageCost,
        totalExpenses,
      },
      netProfitLoss,
      profitMarginPercent,
      status: netProfitLoss >= 0 ? 'profit' : 'loss',
      productionSummary: {
        totalProduced: productionAgg[0]?.totalProduced || 0,
        totalSold: productionAgg[0]?.totalSold || 0,
      },
    },
  });
});

function prodVal(v) {
  return typeof v === 'number' ? v : 0;
}

module.exports = {
  createProductionEntry,
  listProductionEntries,
  calculateArtisanWages,
  payArtisanWage,
  listWageHistory,
  addIncomeEntry,
  listIncomeEntries,
  getProfitLossSummary,
};
