const Notification = require('../models/Notification');
const { emitToRoom } = require('../sockets/socketService');

async function createAndEmitNotification({
  recipientType,
  recipientId = null,
  clusterId = null,
  messageCode,
  messages,
  category = 'system',
  relatedEntityType = '',
  relatedEntityId = null,
  metadata = {},
}) {
  const notification = await Notification.create({
    recipientType,
    recipientId,
    clusterId,
    messageCode,
    messages,
    category,
    relatedEntityType,
    relatedEntityId,
    metadata,
  });

  const payload = {
    id: notification._id,
    recipientType,
    recipientId,
    clusterId,
    messageCode,
    messages,
    category,
    relatedEntityType,
    relatedEntityId,
    metadata,
    createdAt: notification.createdAt,
  };

  if (recipientType === 'company' && recipientId) {
    emitToRoom(`company:${recipientId}`, 'notification:new', payload);
  } else if (recipientType === 'cluster_user') {
    if (clusterId) emitToRoom(`cluster:${clusterId}`, 'notification:new', payload);
    if (recipientId) emitToRoom(`user:${recipientId}`, 'notification:new', payload);
  } else if (recipientType === 'customer' && recipientId) {
    emitToRoom(`customer:${recipientId}`, 'notification:new', payload);
  }
  emitToRoom('admin:all', 'notification:new', payload);

  return notification;
}

module.exports = { createAndEmitNotification };
