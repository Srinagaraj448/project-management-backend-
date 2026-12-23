const User = require(
  "../auth/auth.model"
);

const {
  createNotification,
  findUserNotifications,
  markNotificationRead,
  deleteUserNotification,
  markAllNotificationsRead,
} = require("./notification.service");

// Get logged-in user's notifications
const getNotifications = async (
  req,
  res
) => {
  try {
    const notifications =
      await findUserNotifications(
        req.user.userId
      );

    return res.status(200).json({
      success: true,
      notifications,
    });
  } catch (error) {
    console.error(
      "Get notifications error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to get notifications",
    });
  }
};

// Admin or manager creates notification
const addNotification = async (
  req,
  res
) => {
  try {
    const {
      user,
      message,
      type,
    } = req.body;

    if (!user || !message) {
      return res.status(400).json({
        success: false,
        message:
          "User and message are required",
      });
    }

    const existingUser =
      await User.findById(user);

    if (!existingUser) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const notification =
      await createNotification({
        user,
        message,
        type: type || "general",
      });

    return res.status(201).json({
      success: true,
      message:
        "Notification created successfully",
      notification,
    });
  } catch (error) {
    console.error(
      "Create notification error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to create notification",
    });
  }
};

// Mark one notification as read
const markAsRead = async (
  req,
  res
) => {
  try {
    const notification =
      await markNotificationRead(
        req.params.id,
        req.user.userId
      );

    if (!notification) {
      return res.status(404).json({
        success: false,
        message:
          "Notification not found",
      });
    }

    return res.status(200).json({
      success: true,
      message:
        "Notification marked as read",
      notification,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message:
        "Unable to update notification",
    });
  }
};

// Mark every notification as read
const markAllAsRead = async (
  req,
  res
) => {
  try {
    await markAllNotificationsRead(
      req.user.userId
    );

    return res.status(200).json({
      success: true,
      message:
        "All notifications marked as read",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message:
        "Unable to update notifications",
    });
  }
};

// Delete one notification
const deleteNotification = async (
  req,
  res
) => {
  try {
    const notification =
      await deleteUserNotification(
        req.params.id,
        req.user.userId
      );

    if (!notification) {
      return res.status(404).json({
        success: false,
        message:
          "Notification not found",
      });
    }

    return res.status(200).json({
      success: true,
      message:
        "Notification deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message:
        "Unable to delete notification",
    });
  }
};

module.exports = {
  getNotifications,
  addNotification,
  markAsRead,
  markAllAsRead,
  deleteNotification,
};