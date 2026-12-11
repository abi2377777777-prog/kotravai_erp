const Notification = require('../models/Notification');
const { AppError, asyncHandler } = require('../utils/errors');
const { sendSuccess } = require('../utils/i18n');
const { parsePagination, paginationMeta } = require('../utils/pagination');

function buildNotificationScope(user) {
  if (user.role === 'super_admin') return {};
  if (user.role === 'company') return { recipientType: 'company', recipientId: user.id };
  if (user.role === 'customer') return { recipientType: 'customer', recipientId: user.id };
  return {
    recipientType: 'cluster_user',
    $or: [{ clusterId: user.clusterId }, { recipientId: user.id }],
  };
}

const listNotifications = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const scope = buildNotificationScope(req.user);
  if (req.query.unreadOnly === 'true') {
    scope.isRead = false;
  }

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(scope).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments(scope),
    Notification.countDocuments({ ...buildNotificationScope(req.user), isRead: false }),
  ]);

  return sendSuccess(res, req, {
    messageCode: 'NOTIFICATIONS_FETCHED',
    data: { notifications, unreadCount },
    meta: paginationMeta(total, page, limit),
  });
});

const markNotificationRead = asyncHandler(async (req, res) => {
  const scope = buildNotificationScope(req.user);
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, ...scope },
    { isRead: true, readAt: new Date() },
    { new: true }
  );

  if (!notification) throw new AppError(404, 'NOT_FOUND');

  return sendSuccess(res, req, {
    messageCode: 'NOTIFICATION_MARKED_READ',
    data: notification,
  });
});

module.exports = { listNotifications, markNotificationRead };
