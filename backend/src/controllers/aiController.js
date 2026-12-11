const StockItem = require('../models/StockItem');
const ProductionEntry = require('../models/ProductionEntry');
const PaymentIncome = require('../models/PaymentIncome');
const QualityCheck = require('../models/QualityCheck');
const { getClusterConfig } = require('../config/clusters');
const { callAiService } = require('../services/aiServiceClient');
const { asyncHandler } = require('../utils/errors');
const { sendSuccess } = require('../utils/i18n');

async function gatherClusterContext(clusterId) {
  const clusterConfig = getClusterConfig(clusterId);
  const [stockItems, productionEntries, payments, qualityChecks] = await Promise.all([
    StockItem.find({ clusterId }).lean(),
    ProductionEntry.find({ clusterId }).sort({ productionDate: -1 }).limit(50).lean(),
    PaymentIncome.find({ clusterId }).lean(),
    QualityCheck.find({ clusterId }).lean(),
  ]);

  let rawMaterialCost = 0;
  let loadResourceCost = 0;
  for (const s of stockItems) {
    if (s.isLoadResource) loadResourceCost += s.totalCost || 0;
    else rawMaterialCost += s.totalCost || 0;
  }

  let totalIncome = 0;
  let totalWages = 0;
  for (const p of payments) {
    if (p.entryKind === 'income') totalIncome += p.amount || 0;
    if (p.entryKind === 'wage_payment') totalWages += p.amount || 0;
  }

  const totalProduced = productionEntries.reduce((a, b) => a + (b.quantityProduced || 0), 0);
  const totalSold = productionEntries.reduce((a, b) => a + (b.quantitySold || 0), 0);
  const prodRevenue = productionEntries.reduce((a, b) => a + (b.totalRevenue || 0), 0);
  const totalChecked = qualityChecks.reduce((a, b) => a + (b.totalChecked || 0), 0);
  const totalDefects = qualityChecks.reduce((a, b) => a + (b.defectCount || 0), 0);
  const defectRatePercent = totalChecked > 0 ? Number(((totalDefects / totalChecked) * 100).toFixed(2)) : 0;

  return {
    clusterId,
    clusterNameEn: clusterConfig.nameEn,
    clusterNameTa: clusterConfig.nameTa,
    rawMaterialCost: Number(rawMaterialCost.toFixed(2)),
    loadResourceCost: Number(loadResourceCost.toFixed(2)),
    totalWages: Number(totalWages.toFixed(2)),
    totalRevenue: Number(Math.max(totalIncome, prodRevenue).toFixed(2)),
    totalProduced,
    totalSold,
    defectRatePercent,
    stockItemsCount: stockItems.length,
    historicalBatches: productionEntries.map((p) => ({
      productNameEn: p.productNameEn,
      productNameTa: p.productNameTa,
      quantityProduced: p.quantityProduced,
      quantitySold: p.quantitySold,
      materialCostUsed: p.materialCostUsed,
      loadCostUsed: p.loadCostUsed,
      laborCostAllocated: p.laborCostAllocated,
      costPerUnit: p.costPerUnit,
      unitSellingPrice: p.unitSellingPrice,
    })),
    stockSnapshot: stockItems.slice(0, 30).map((s) => ({
      categoryKey: s.categoryKey,
      nameEn: s.nameEn,
      nameTa: s.nameTa,
      isLoadResource: s.isLoadResource,
      quantity: s.quantity,
      totalCost: s.totalCost,
    })),
  };
}

const analyzeProfitLoss = asyncHandler(async (req, res) => {
  const context = await gatherClusterContext(req.clusterId);
  const aiResponse = await callAiService('/ai/profit-loss-analysis', {
    ...context,
    overrides: req.body || {},
  });

  return sendSuccess(res, req, {
    messageCode: 'AI_ANALYSIS_SUCCESS',
    data: aiResponse,
  });
});

const predictCostPerUnit = asyncHandler(async (req, res) => {
  const context = await gatherClusterContext(req.clusterId);
  const aiResponse = await callAiService('/ai/cost-per-unit-prediction', {
    clusterId: req.clusterId,
    clusterNameEn: context.clusterNameEn,
    clusterNameTa: context.clusterNameTa,
    plannedQuantity: req.body.plannedQuantity,
    materialCost: req.body.materialCost ?? context.rawMaterialCost,
    loadCost: req.body.loadCost ?? context.loadResourceCost,
    laborCost: req.body.laborCost ?? context.totalWages,
    expectedDefectRatePercent: req.body.expectedDefectRatePercent ?? context.defectRatePercent,
    targetMarginPercent: req.body.targetMarginPercent ?? 25,
    historicalBatches: context.historicalBatches,
  });

  return sendSuccess(res, req, {
    messageCode: 'AI_ANALYSIS_SUCCESS',
    data: aiResponse,
  });
});

const getProductionSuggestions = asyncHandler(async (req, res) => {
  const context = await gatherClusterContext(req.clusterId);
  const aiResponse = await callAiService('/ai/production-suggestions', {
    ...context,
    targetBudget: req.body?.targetBudget || null,
  });

  return sendSuccess(res, req, {
    messageCode: 'AI_ANALYSIS_SUCCESS',
    data: aiResponse,
  });
});

module.exports = {
  analyzeProfitLoss,
  predictCostPerUnit,
  getProductionSuggestions,
};
