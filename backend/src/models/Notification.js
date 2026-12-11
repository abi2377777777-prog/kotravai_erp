const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    recipientType: {
      type: String,
      enum: ['company', 'cluster_user', 'customer', 'super_admin'],
      required: true,
      index: true,
    },
    recipientId: { type: mongoose.Schema.Types.ObjectId, default: null, index: true },
    clusterId: { type: String, default: null, index: true },
    messageCode: { type: String, required: true },
    messages: {
      en: { type: String, required: true },
      ta: { type: String, required: true },
    },
    category: {
      type: String,
      enum: ['stock_request', 'customer_order', 'erp_alert', 'system'],
      default: 'system',
    },
    relatedEntityType: { type: String, default: '' },
    relatedEntityId: { type: mongoose.Schema.Types.ObjectId, default: null },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Notification', notificationSchema);
