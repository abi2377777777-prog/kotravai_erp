const mongoose = require('mongoose');
const { CLUSTER_IDS } = require('../config/clusters');

const paymentIncomeSchema = new mongoose.Schema(
  {
    clusterId: { type: String, enum: CLUSTER_IDS, required: true, index: true },
    entryKind: {
      type: String,
      enum: ['wage_payment', 'income'],
      required: true,
      index: true,
    },
    // Wage payment fields
    employeeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', default: null, index: true },
    periodStart: { type: String, default: '' },
    periodEnd: { type: String, default: '' },
    daysWorked: { type: Number, min: 0, default: 0 },
    workUnits: { type: Number, min: 0, default: 0 },
    // Income fields
    sourceEn: { type: String, default: '', trim: true },
    sourceTa: { type: String, default: '', trim: true },
    productionEntryId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProductionEntry', default: null },
    // Shared finance fields
    amount: { type: Number, required: true, min: 0 },
    runningTotal: { type: Number, default: 0 },
    paymentMethod: { type: String, default: 'cash', trim: true },
    referenceNumber: { type: String, default: '', trim: true },
    notes: { type: String, default: '', trim: true },
    entryDate: { type: Date, default: Date.now, index: true },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'UserAccount', default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('PaymentIncome', paymentIncomeSchema);
