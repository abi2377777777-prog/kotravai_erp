const mongoose = require('mongoose');
const { CLUSTER_IDS } = require('../config/clusters');

const stockItemSchema = new mongoose.Schema(
  {
    clusterId: { type: String, enum: CLUSTER_IDS, required: true, index: true },
    categoryKey: { type: String, required: true, trim: true, index: true },
    nameEn: { type: String, required: true, trim: true },
    nameTa: { type: String, required: true, trim: true },
    isLoadResource: { type: Boolean, default: false },
    // Quantity is omitted / null for load-based resources (e.g., firing, energy, transport)
    quantity: { type: Number, min: 0, default: null },
    loadCount: { type: Number, min: 1, default: 1 },
    unit: { type: String, required: true, trim: true, default: 'kg' },
    unitPrice: { type: Number, min: 0, default: 0 },
    totalCost: { type: Number, required: true, min: 0, default: 0 },
    // Foods cluster batch & expiry support
    batchNumber: { type: String, default: '', trim: true },
    manufactureDate: { type: Date, default: null },
    expiryDate: { type: Date, default: null },
    // Provenance when auto-transferred from a Company StockRequest
    sourceCompanyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', default: null },
    sourceRequestId: { type: mongoose.Schema.Types.ObjectId, ref: 'StockRequest', default: null },
    notes: { type: String, default: '', trim: true },
    notesTa: { type: String, default: '', trim: true },
    translationStatus: { type: String, enum: ['completed', 'pending'], default: 'completed' },
    lastUpdatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'UserAccount', default: null },
  },
  { timestamps: true }
);

stockItemSchema.index({ clusterId: 1, categoryKey: 1, nameEn: 1 });

module.exports = mongoose.model('StockItem', stockItemSchema);
