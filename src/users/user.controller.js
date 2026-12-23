const bcrypt = require("bcryptjs");

const User = require(
  "../auth/auth.model"
);

const {
  findAllUsers,
  findUserById,
  updateUserRoleById,
  updateUserStatusById,
  deleteUserById,
} = require("./user.service");

// Get all employees/users
const getUsers = async (req, res) => {
  try {
    const users = await findAllUsers();

    return res.status(200).json({
      success: true,
      users,
    });
  } catch (error) {
    console.error(
      "Get users error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Unable to get users",
    });
  }
};

// Get one employee/user
const getUser = async (req, res) => {
  try {
    const user = await findUserById(
      req.params.id,
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to get user",
    });
  }
};

// Change employee role
const updateUserRole = async (
  req,
  res
) => {
  try {
    const { role } = req.body;

    const allowedRoles = [
      "admin",
      "manager",
      "user",
    ];

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user role",
      });
    }

    const user = await updateUserRoleById(
      req.params.id,
      role
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      message:
        "User role updated successfully",
      user,
    });
  } catch (error) {
    console.error(
      "Update user role error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to update user role",
    });
  }
};

// Enable or disable employee
const updateUserStatus = async (
  req,
  res
) => {
  try {
    const { isActive } = req.body;

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        success: false,
        message:
          "isActive must be true or false",
      });
    }

    const user =
      await updateUserStatusById(
        req.params.id,
        isActive
      );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      message:
        "User status updated successfully",
      user,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message:
        "Unable to update user status",
    });
  }
};

// Delete employee
const deleteUser = async (req, res) => {
  try {
    if (
      req.params.id === req.user.userId
    ) {
      return res.status(400).json({
        success: false,
        message:
          "You cannot delete your own account",
      });
    }

    const user = await deleteUserById(
      req.params.id
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      message:
        "User deleted successfully",
    });
  } catch (error) {
    console.error(
      "Delete user error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to delete user",
    });
  }
};

const createUser = async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      role,
    } = req.body;

    if (
      !name ||
      !email ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Name, email and password are required",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message:
          "Password must contain at least 6 characters",
      });
    }

    const allowedRoles = [
      "admin",
      "manager",
      "user",
    ];

    const selectedRole =
      role || "user";

    if (
      !allowedRoles.includes(
        selectedRole
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid employee role",
      });
    }

    const normalizedEmail =
      email.trim().toLowerCase();

    const existingUser =
      await User.findOne({
        email: normalizedEmail,
      });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message:
          "An employee with this email already exists",
      });
    }

    const hashedPassword =
      await bcrypt.hash(
        password,
        10
      );

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: selectedRole,
      isActive: true,
    });

    const employee = {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };

    return res.status(201).json({
      success: true,
      message:
        "Employee added successfully",
      user: employee,
    });
  } catch (error) {
    console.error(
      "Create employee error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to add employee",
    });
  }
};

module.exports = {
  createUser,
  getUsers,
  getUser,
  updateUserRole,
  updateUserStatus,
  deleteUser,
};