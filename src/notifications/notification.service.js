const Notification = require(
  "./notification.model"
);

const createNotification = async (data) => {
  return Notification.create(data);
};

const findUserNotifications = async (
  userId
) => {
  return Notification.find({
    user: userId,
  }).sort({
    createdAt: -1,
  });
};

const markNotificationRead = async (
  notificationId,
  userId
) => {
  return Notification.findOneAndUpdate(
    {
      _id: notificationId,
      user: userId,
    },
    {
      read: true,
    },
    {
      new: true,
    }
  );
};

const deleteUserNotification = async (
  notificationId,
  userId
) => {
  return Notification.findOneAndDelete({
    _id: notificationId,
    user: userId,
  });
};

const markAllNotificationsRead = async (
  userId
) => {
  return Notification.updateMany(
    {
      user: userId,
      read: false,
    },
    {
      read: true,
    }
  );
};

module.exports = {
  createNotification,
  findUserNotifications,
  markNotificationRead,
  deleteUserNotification,
  markAllNotificationsRead,
};