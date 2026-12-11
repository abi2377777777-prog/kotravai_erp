const mongoose = require('mongoose');
const { CLUSTER_IDS } = require('../config/clusters');

const qualityCheckSchema = new mongoose.Schema(
  {
    clusterId: { type: String, enum: CLUSTER_IDS, required: true, index: true },
    batchCode: { type: String, required: true, trim: true, index: true },
    productionEntryId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProductionEntry', default: null },
    productNameEn: { type: String, required: true, trim: true },
    productNameTa: { type: String, required: true, trim: true },
    inspectorName: { type: String, required: true, trim: true },
    totalChecked: { type: Number, required: true, min: 1 },
    passedCount: { type: Number, required: true, min: 0 },
    defectCount: { type: Number, required: true, min: 0 },
    defectRatePercent: { type: Number, min: 0, max: 100, default: 0 },
    status: { type: String, enum: ['pass', 'fail'], required: true, index: true },
    grade: { type: String, enum: ['A', 'B', 'C', 'reject'], required: true },
    defects: { type: [String], default: [] },
    notes: { type: String, default: '', trim: true },
    notesTa: { type: String, default: '', trim: true },
    translationStatus: { type: String, enum: ['completed', 'pending'], default: 'completed' },
    photo: { type: String, default: '' },
    checkedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('QualityCheck', qualityCheckSchema);
