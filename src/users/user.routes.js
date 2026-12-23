const express = require("express");

const {
  createUser,
  getUsers,
  getUser,
  updateUserRole,
  updateUserStatus,
  deleteUser,
} = require("./user.controller");

const {
  protect,
  authorizeRoles,
} = require("../auth/auth.middleware");

const router = express.Router();

router.use(protect);

// Admin can add employees.
// Admin and manager can view employees.
router
  .route("/")
  .get(
    authorizeRoles(
      "admin",
      "manager"
    ),
    getUsers
  )
  .post(
    authorizeRoles("admin"),
    createUser
  );

// Admin and manager can view one employee.
router.get(
  "/:id",
  authorizeRoles(
    "admin",
    "manager"
  ),
  getUser
);

// Admin-only actions.
router.patch(
  "/:id/role",
  authorizeRoles("admin"),
  updateUserRole
);

router.patch(
  "/:id/status",
  authorizeRoles("admin"),
  updateUserStatus
);

router.delete(
  "/:id",
  authorizeRoles("admin"),
  deleteUser
);

module.exports = router;