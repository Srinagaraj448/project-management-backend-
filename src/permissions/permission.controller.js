const {
  getAllUserPermissions,
  getPermissionByUserId,
  updatePermissionByUserId,
} = require("./permission.service");

const getPermissions = async (req, res, next) => {
  try {
    const data = await getAllUserPermissions();

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    next(error);
  }
};

const getUserPermission = async (req, res, next) => {
  try {
    const data = await getPermissionByUserId(
      req.params.userId
    );

    if (!data) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    next(error);
  }
};

const getMyPermissions = async (req, res, next) => {
  try {
    const data = await getPermissionByUserId(
      req.user._id
    );

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    next(error);
  }
};

const updateUserPermission = async (req, res, next) => {
  try {
    const data = await updatePermissionByUserId(
      req.params.userId,
      req.body.permissions
    );

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    if (
      error.message === "Invalid user ID" ||
      error.message === "User not found" ||
      error.message === "Admin permissions cannot be disabled"
    ) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    next(error);
  }
};

module.exports = {
  getPermissions,
  getUserPermission,
  getMyPermissions,
  updateUserPermission,
};