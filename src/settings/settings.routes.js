const express = require("express");

const {
  getSettings,
  updateProfile,
  updatePreferences,
  changePassword,
  deleteAccount,
} = require(
  "./settings.controller"
);

const {
  protect,
} = require(
  "../auth/auth.middleware"
);

const router = express.Router();

router.use(protect);

router.get(
  "/",
  getSettings
);

router.put(
  "/profile",
  updateProfile
);

router.put(
  "/preferences",
  updatePreferences
);

router.put(
  "/password",
  changePassword
);

router.delete(
  "/account",
  deleteAccount
);

module.exports = router;