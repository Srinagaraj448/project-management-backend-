const express = require("express");

const {
  getPermissions,
  getUserPermission,
  getMyPermissions,
  updateUserPermission,
} = require("../permissions/permission.controller");

const {
  protect,
  authorizeRoles,
} = require("../auth/auth.middleware");

const router = express.Router();

router.use(protect);

router.get("/me", getMyPermissions);

router.get(
  "/",
  authorizeRoles("admin"),
  getPermissions
);

router.get(
  "/:userId",
  authorizeRoles("admin"),
  getUserPermission
);

router.put(
  "/:userId",
  authorizeRoles("admin"),
  updateUserPermission
);

module.exports = router;