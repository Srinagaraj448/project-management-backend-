const express = require("express");

const {
  register,
  login,
  getProfile,
  logout,
} = require("./auth.controller");

const {
  protect,
  authorizeRoles,
} = require("./auth.middleware");

// Joi validation middleware
const validate = require("../middleware/validate.middleware");

// Joi schemas
const {
  registerSchema,
  loginSchema,
} = require("./auth.validation");

const router = express.Router();

// Public routes
router.post(
  "/register",
  validate(registerSchema),
  register
);

router.post(
  "/login",
  validate(loginSchema),
  login
);

// Protected routes
router.get("/profile", protect, getProfile);

router.post("/logout", protect, logout);

// Admin-only test route
router.get(
  "/admin",
  protect,
  authorizeRoles("admin"),
  (req, res) => {
    res.status(200).json({
      success: true,
      message: "Welcome, Admin",
    });
  }
);

// Admin and Manager test route
router.get(
  "/management",
  protect,
  authorizeRoles("admin", "manager"),
  (req, res) => {
    res.status(200).json({
      success: true,
      message: "Welcome to the management page",
    });
  }
);

module.exports = router;