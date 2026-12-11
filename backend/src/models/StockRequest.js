const mongoose = require('mongoose');
const { CLUSTER_IDS } = require('../config/clusters');

const stockRequestItemSchema = new mongoose.Schema(
  {
    companyProductId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CompanyProduct',
      default: null,
    },
    materialNameEn: { type: String, required: true, trim: true },
    materialNameTa: { type: String, default: '', trim: true },
    targetCategoryKey: { type: String, default: '', trim: true },
    unit: { type: String, required: true, trim: true },
    requestedQuantity: { type: Number, required: true, min: 0.01 },
    allowedQuantity: { type: Number, min: 0, default: 0 },
    unitPrice: { type: Number, min: 0, default: 0 },
    lineTotal: { type: Number, min: 0, default: 0 },
  },
  { _id: true }
);

const stockRequestSchema = new mongoose.Schema(
  {
    requestCode: { type: String, required: true, unique: true, index: true },
    clusterId: { type: String, enum: CLUSTER_IDS, required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'UserAccount', required: true, index: true },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    items: { type: [stockRequestItemSchema], validate: (v) => Array.isArray(v) && v.length > 0 },
    notes: { type: String, default: '', trim: true },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'partially_accepted', 'rejected'],
      default: 'pending',
      index: true,
    },
    rejectionReason: { type: String, default: '', trim: true },
    totalAmount: { type: Number, min: 0, default: 0 },
    paymentStatus: {
      type: String,
      enum: ['skipped', 'pending', 'paid', 'failed'],
      default: 'skipped',
    },
    paymentMeta: {
      provider: { type: String, default: 'skipped_stub' },
      referenceId: { type: String, default: null },
      recordedAt: { type: Date, default: Date.now },
    },
    reviewedAt: { type: Date, default: null },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('StockRequest', stockRequestSchema);
