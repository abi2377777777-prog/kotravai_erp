const mongoose = require('mongoose');
const { CLUSTER_IDS } = require('../config/clusters');

const workflowAssignmentSchema = new mongoose.Schema(
  {
    clusterId: { type: String, enum: CLUSTER_IDS, required: true, index: true },
    workOrderCode: { type: String, required: true, trim: true, index: true },
    titleEn: { type: String, required: true, trim: true },
    titleTa: { type: String, required: true, trim: true },
    targetQuantity: { type: Number, required: true, min: 1 },
    completedQuantity: { type: Number, min: 0, default: 0 },
    assignedArtisans: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Employee' }],
    currentStageKey: { type: String, required: true, trim: true },
    stageHistory: [
      {
        stageKey: String,
        stageNameEn: String,
        stageNameTa: String,
        updatedAt: { type: Date, default: Date.now },
        notes: { type: String, default: '' },
      },
    ],
    status: {
      type: String,
      enum: ['planned', 'in_progress', 'completed', 'on_hold'],
      default: 'planned',
      index: true,
    },
    dueDate: { type: Date, default: null },
    linkedCustomerOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'CustomerOrder', default: null },
    notes: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('WorkflowAssignment', workflowAssignmentSchema);
