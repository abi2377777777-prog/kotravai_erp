const mongoose = require('mongoose');
const { CLUSTER_IDS } = require('../config/clusters');

const orderItemSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CompanyProduct',
      required: true,
    },
    clusterId: {
      type: String,
      enum: [...CLUSTER_IDS, null],
      default: null,
    },
    nameEn: { type: String, required: true, trim: true },
    nameTa: { type: String, required: true, trim: true },
    descriptionEn: { type: String, default: '', trim: true },
    descriptionTa: { type: String, default: '', trim: true },
    image: { type: String, default: '' },
    unit: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: true }
);

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    note: { type: String, default: '' },
    noteTa: { type: String, default: '' },
    changedByRole: { type: String, default: '' },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const customerOrderSchema = new mongoose.Schema(
  {
    orderCode: { type: String, required: true, unique: true, index: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    clusterId: {
      type: String,
      enum: [...CLUSTER_IDS, null],
      default: null,
      index: true,
    },
    clusterNameEn: { type: String, default: '' },
    clusterNameTa: { type: String, default: '' },
    items: { type: [orderItemSchema], validate: (v) => Array.isArray(v) && v.length > 0 },
    estimatedTotal: { type: Number, required: true, min: 0 },
    finalTotal: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ['placed', 'accepted', 'rejected', 'in_production', 'ready', 'out_for_delivery', 'delivered'],
      default: 'placed',
      index: true,
    },
    productionProgress: { type: Number, min: 0, max: 100, default: 0 },
    expectedDeliveryDate: { type: Date, default: null },
    rejectionReason: { type: String, default: '', trim: true },
    rejectionReasonTa: { type: String, default: '', trim: true },
    shippingAddress: { type: String, required: true, trim: true },
    notes: { type: String, default: '', trim: true },
    notesTa: { type: String, default: '', trim: true },
    translationStatus: { type: String, enum: ['completed', 'pending'], default: 'completed' },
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
    statusHistory: { type: [statusHistorySchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model('CustomerOrder', customerOrderSchema);
