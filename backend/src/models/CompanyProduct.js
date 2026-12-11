const mongoose = require('mongoose');
const { CLUSTER_IDS } = require('../config/clusters');

const companyProductSchema = new mongoose.Schema(
  {
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company',
      required: true,
      index: true,
    },
    clusterId: {
      type: String,
      enum: [...CLUSTER_IDS, null],
      default: null,
      index: true,
    },
    sku: { type: String, trim: true, default: '' },
    nameEn: { type: String, required: true, trim: true },
    nameTa: { type: String, required: true, trim: true },
    descriptionEn: { type: String, default: '', trim: true },
    descriptionTa: { type: String, default: '', trim: true },
    category: { type: String, required: true, trim: true },
    categoryTa: { type: String, default: '', trim: true },
    unit: { type: String, required: true, trim: true, default: 'kg' },
    price: { type: Number, required: true, min: 0 },
    stockQuantity: { type: Number, required: true, min: 0, default: 0 },
    image: { type: String, default: '' },
    isRawMaterial: { type: Boolean, default: true },
    translationStatus: { type: String, enum: ['completed', 'pending'], default: 'completed' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

companyProductSchema.index({ companyId: 1, nameEn: 1 });

module.exports = mongoose.model('CompanyProduct', companyProductSchema);
