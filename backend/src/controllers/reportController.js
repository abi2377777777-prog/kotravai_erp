const StockItem = require('../models/StockItem');
const ProductionEntry = require('../models/ProductionEntry');
const PaymentIncome = require('../models/PaymentIncome');
const { generateCsv, generatePdfBuffer } = require('../services/reportService');
const { asyncHandler } = require('../utils/errors');
const { sendSuccess } = require('../utils/i18n');

function buildDateAndAmountFilter({ startDate, endDate, minAmount, maxAmount }, dateField, amountField) {
  const filter = {};
  if (startDate || endDate) {
    filter[dateField] = {};
    if (startDate) filter[dateField].$gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setUTCHours(23, 59, 59, 999);
      filter[dateField].$lte = end;
    }
  }
  if (minAmount !== undefined || maxAmount !== undefined) {
    filter[amountField] = {};
    if (minAmount !== undefined && minAmount !== '') filter[amountField].$gte = Number(minAmount);
    if (maxAmount !== undefined && maxAmount !== '') filter[amountField].$lte = Number(maxAmount);
  }
  return filter;
}

async function deliverReport(req, res, { filename, title, columns, rows, summary }) {
  const format = (req.query.format || 'json').toLowerCase();

  if (format === 'csv') {
    const csv = generateCsv(columns, rows);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}.csv"`);
    return res.status(200).send(csv);
  }

  if (format === 'pdf') {
    const buffer = await generatePdfBuffer({
      title,
      subtitle: `Cluster: ${req.clusterId} | Generated: ${new Date().toISOString()}`,
      columns,
      rows,
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}.pdf"`);
    return res.status(200).send(buffer);
  }

  return sendSuccess(res, req, {
    messageCode: 'PROFILE_FETCHED',
    data: { rows, summary },
  });
}

const getStockReport = asyncHandler(async (req, res) => {
  const filter = {
    clusterId: req.clusterId,
    ...buildDateAndAmountFilter(req.query, 'createdAt', 'totalCost'),
  };
  if (req.query.categoryKey) filter.categoryKey = req.query.categoryKey;

  const items = await StockItem.find(filter).sort({ createdAt: -1 }).lean();
  const rows = items.map((item) => ({
    categoryKey: item.categoryKey,
    nameEn: item.nameEn,
    nameTa: item.nameTa,
    quantity: item.isLoadResource ? `${item.loadCount || 1} load` : item.quantity,
    unit: item.unit,
    unitPrice: item.unitPrice,
    totalCost: item.totalCost,
    date: new Date(item.createdAt).toISOString().slice(0, 10),
  }));

  const totalCost = Number(items.reduce((acc, i) => acc + (i.totalCost || 0), 0).toFixed(2));

  return deliverReport(req, res, {
    filename: `stock-report-${req.clusterId}`,
    title: `Kottravai ERP - Stock Report (${req.clusterId})`,
    columns: [
      { key: 'categoryKey', label: 'Category' },
      { key: 'nameEn', label: 'Item' },
      { key: 'quantity', label: 'Qty / Load' },
      { key: 'unitPrice', label: 'Unit Price' },
      { key: 'totalCost', label: 'Total Cost' },
      { key: 'date', label: 'Date' },
    ],
    rows,
    summary: { count: rows.length, totalCost },
  });
});

const getProductionReport = asyncHandler(async (req, res) => {
  const filter = {
    clusterId: req.clusterId,
    ...buildDateAndAmountFilter(req.query, 'productionDate', 'totalRevenue'),
  };

  const entries = await ProductionEntry.find(filter).sort({ productionDate: -1 }).lean();
  const rows = entries.map((e) => ({
    batchCode: e.batchCode,
    productNameEn: e.productNameEn,
    quantityProduced: e.quantityProduced,
    quantitySold: e.quantitySold,
    costPerUnit: e.costPerUnit,
    totalRevenue: e.totalRevenue,
    date: new Date(e.productionDate).toISOString().slice(0, 10),
  }));

  const totalProduced = entries.reduce((acc, e) => acc + (e.quantityProduced || 0), 0);
  const totalSold = entries.reduce((acc, e) => acc + (e.quantitySold || 0), 0);
  const totalRevenue = Number(entries.reduce((acc, e) => acc + (e.totalRevenue || 0), 0).toFixed(2));

  return deliverReport(req, res, {
    filename: `production-report-${req.clusterId}`,
    title: `Kottravai ERP - Production Report (${req.clusterId})`,
    columns: [
      { key: 'batchCode', label: 'Batch' },
      { key: 'productNameEn', label: 'Product' },
      { key: 'quantityProduced', label: 'Produced' },
      { key: 'quantitySold', label: 'Sold' },
      { key: 'costPerUnit', label: 'Cost/Unit' },
      { key: 'totalRevenue', label: 'Revenue' },
    ],
    rows,
    summary: { count: rows.length, totalProduced, totalSold, totalRevenue },
  });
});

const getPaymentReport = asyncHandler(async (req, res) => {
  const filter = {
    clusterId: req.clusterId,
    ...buildDateAndAmountFilter(req.query, 'entryDate', 'amount'),
  };
  if (req.query.entryKind) filter.entryKind = req.query.entryKind;

  const entries = await PaymentIncome.find(filter)
    .populate('employeeId', 'name employeeCode')
    .sort({ entryDate: -1 })
    .lean();

  const rows = entries.map((p) => ({
    entryKind: p.entryKind,
    party: p.entryKind === 'wage_payment' ? p.employeeId?.name || 'Artisan' : p.sourceEn,
    amount: p.amount,
    runningTotal: p.runningTotal,
    paymentMethod: p.paymentMethod,
    date: new Date(p.entryDate).toISOString().slice(0, 10),
  }));

  const totalWages = Number(
    entries.filter((e) => e.entryKind === 'wage_payment').reduce((a, b) => a + b.amount, 0).toFixed(2)
  );
  const totalIncome = Number(
    entries.filter((e) => e.entryKind === 'income').reduce((a, b) => a + b.amount, 0).toFixed(2)
  );

  return deliverReport(req, res, {
    filename: `payment-report-${req.clusterId}`,
    title: `Kottravai ERP - Payment & Income Report (${req.clusterId})`,
    columns: [
      { key: 'entryKind', label: 'Type' },
      { key: 'party', label: 'Employee / Source' },
      { key: 'amount', label: 'Amount' },
      { key: 'runningTotal', label: 'Running Total' },
      { key: 'paymentMethod', label: 'Method' },
      { key: 'date', label: 'Date' },
    ],
    rows,
    summary: { count: rows.length, totalWages, totalIncome },
  });
});

module.exports = {
  getStockReport,
  getProductionReport,
  getPaymentReport,
};
