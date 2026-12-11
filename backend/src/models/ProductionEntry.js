const mongoose = require('mongoose');
const { CLUSTER_IDS } = require('../config/clusters');

const productionEntrySchema = new mongoose.Schema(
  {
    clusterId: { type: String, enum: CLUSTER_IDS, required: true, index: true },
    batchCode: { type: String, required: true, trim: true, index: true },
    productNameEn: { type: String, required: true, trim: true },
    productNameTa: { type: String, required: true, trim: true },
    unit: { type: String, default: 'unit', trim: true },
    quantityProduced: { type: Number, required: true, min: 0 },
    quantitySold: { type: Number, min: 0, default: 0 },
    unitSellingPrice: { type: Number, min: 0, default: 0 },
    materialCostUsed: { type: Number, min: 0, default: 0 },
    loadCostUsed: { type: Number, min: 0, default: 0 },
    laborCostAllocated: { type: Number, min: 0, default: 0 },
    costPerUnit: { type: Number, min: 0, default: 0 },
    totalRevenue: { type: Number, min: 0, default: 0 },
    productionDate: { type: Date, default: Date.now, index: true },
    notes: { type: String, default: '', trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'UserAccount', default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ProductionEntry', productionEntrySchema);
