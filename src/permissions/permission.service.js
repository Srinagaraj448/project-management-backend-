const mongoose = require("mongoose");

const Permission = require("./permission.model");
const User = require("../users/user.model");

const defaultEmployeePermissions = {
  dashboard: true,
  users: false,
  projects: true,
  tasks: true,
  stories: true,
  testCases: true,
  defects: true,
  reports: false,
  settings: false,
  accessManagement: false,
};

const getAllUserPermissions = async () => {
  const users = await User.find({
    isDeleted: {
      $ne: true,
    },
  })
    .select("name email role")
    .sort({
      name: 1,
    });

  const permissions = await Permission.find()
    .populate("user", "name email role");

  const permissionMap = new Map();

  permissions.forEach((record) => {
    if (record.user) {
      permissionMap.set(
        record.user._id.toString(),
        record.permissions
      );
    }
  });

  return users.map((user) => ({
    user,
    permissions:
      user.role === "admin"
        ? {
            dashboard: true,
            users: true,
            projects: true,
            tasks: true,
            stories: true,
            testCases: true,
            defects: true,
            reports: true,
            settings: true,
            accessManagement: true,
          }
        : permissionMap.get(user._id.toString()) ||
          defaultEmployeePermissions,
  }));
};

const getPermissionByUserId = async (userId) => {
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    return null;
  }

  const user = await User.findById(userId).select(
    "name email role"
  );

  if (!user) {
    return null;
  }

  if (user.role === "admin") {
    return {
      user,
      permissions: {
        dashboard: true,
        users: true,
        projects: true,
        tasks: true,
        stories: true,
        testCases: true,
        defects: true,
        reports: true,
        settings: true,
        accessManagement: true,
      },
    };
  }

  let record = await Permission.findOne({
    user: userId,
  });

  if (!record) {
    record = await Permission.create({
      user: userId,
      permissions: defaultEmployeePermissions,
    });
  }

  return {
    user,
    permissions: record.permissions,
  };
};

const updatePermissionByUserId = async (
  userId,
  permissions
) => {
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    throw new Error("Invalid user ID");
  }

  const user = await User.findById(userId);

  if (!user) {
    throw new Error("User not found");
  }

  if (user.role === "admin") {
    throw new Error(
      "Admin permissions cannot be disabled"
    );
  }

  const allowedPermissionNames = [
    "dashboard",
    "users",
    "projects",
    "tasks",
    "stories",
    "testCases",
    "defects",
    "reports",
    "settings",
    "accessManagement",
  ];

  const cleanPermissions = {};

  allowedPermissionNames.forEach((permissionName) => {
    if (
      typeof permissions?.[permissionName] === "boolean"
    ) {
      cleanPermissions[permissionName] =
        permissions[permissionName];
    }
  });

  const record =
    (await Permission.findOne({
      user: userId,
    })) ||
    new Permission({
      user: userId,
      permissions: defaultEmployeePermissions,
    });

  // Change only what was sent and keep the other saved permissions
  Object.entries(cleanPermissions).forEach(
    ([permissionName, value]) => {
      record.permissions[permissionName] = value;
    }
  );

  await record.save();

  return record.populate("user", "name email role");
};

module.exports = {
  defaultEmployeePermissions,
  getAllUserPermissions,
  getPermissionByUserId,
  updatePermissionByUserId,
};