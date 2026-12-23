const express = require("express");

const {
  getNotifications,
  addNotification,
  markAsRead,
  markAllAsRead,
  deleteNotification,
} = require(
  "./notification.controller"
);

const {
  protect,
  authorizeRoles,
} = require(
  "../auth/auth.middleware"
);

const router = express.Router();

router.use(protect);

router.get("/", getNotifications);

router.post(
  "/",
  authorizeRoles("admin", "manager"),
  addNotification
);

router.patch(
  "/read-all",
  markAllAsRead
);

router.patch(
  "/:id/read",
  markAsRead
);

router.delete(
  "/:id",
  deleteNotification
);

module.exports = router;