const mongoose = require('mongoose');
const { CLUSTER_IDS } = require('../config/clusters');

const ledgerEntrySchema = new mongoose.Schema(
  {
    clusterId: { type: String, enum: CLUSTER_IDS, required: true, index: true },
    entryType: {
      type: String,
      enum: ['procurement', 'wage_payout', 'income', 'expense'],
      required: true,
      index: true,
    },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', default: null },
    companyName: { type: String, default: '' },
    stockRequestId: { type: mongoose.Schema.Types.ObjectId, ref: 'StockRequest', default: null },
    descriptionEn: { type: String, required: true, trim: true },
    descriptionTa: { type: String, required: true, trim: true },
    items: [
      {
        materialNameEn: String,
        materialNameTa: String,
        quantity: Number,
        unit: String,
        unitPrice: Number,
        lineTotal: Number,
      },
    ],
    amount: { type: Number, required: true, min: 0 },
    paymentStatus: { type: String, default: 'skipped' },
    entryDate: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('LedgerEntry', ledgerEntrySchema);
