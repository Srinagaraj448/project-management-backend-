const bcrypt = require("bcryptjs");

const User = require(
  "../auth/auth.model"
);

const {
  getOrCreateSettings,
  updateUserSettings,
  deleteUserSettings,
} = require("./settings.service");

const getSettings = async (
  req,
  res
) => {
  try {
    const user =
      await User.findById(
        req.user.userId
      ).select(
        "name email role isActive"
      );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const settings =
      await getOrCreateSettings(
        req.user.userId
      );

    return res.status(200).json({
      success: true,
      profile: user,
      settings,
    });
  } catch (error) {
    console.error(
      "Get settings error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to load settings",
    });
  }
};

const updateProfile = async (
  req,
  res
) => {
  try {
    const { name, email } = req.body;

    if (!name || !email) {
      return res.status(400).json({
        success: false,
        message:
          "Name and email are required",
      });
    }

    const emailExists =
      await User.findOne({
        email:
          email.trim().toLowerCase(),

        _id: {
          $ne: req.user.userId,
        },
      });

    if (emailExists) {
      return res.status(409).json({
        success: false,
        message:
          "Email address is already in use",
      });
    }

    const profile =
      await User.findByIdAndUpdate(
        req.user.userId,
        {
          name: name.trim(),

          email:
            email
              .trim()
              .toLowerCase(),
        },
        {
          new: true,
          runValidators: true,
        }
      ).select(
        "name email role isActive"
      );

    if (!profile) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      message:
        "Profile updated successfully",
      profile,
    });
  } catch (error) {
    console.error(
      "Update profile error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to update profile",
    });
  }
};

const updatePreferences = async (
  req,
  res
) => {
  try {
    const {
      appearance,
      notifications,
      preferences,
    } = req.body;

    const settings =
      await updateUserSettings(
        req.user.userId,
        {
          appearance,
          notifications,
          preferences,
        }
      );

    return res.status(200).json({
      success: true,
      message:
        "Settings saved successfully",
      settings,
    });
  } catch (error) {
    console.error(
      "Update settings error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to save settings",
    });
  }
};

const changePassword = async (
  req,
  res
) => {
  try {
    const {
      currentPassword,
      newPassword,
      confirmPassword,
    } = req.body;

    if (
      !currentPassword ||
      !newPassword ||
      !confirmPassword
    ) {
      return res.status(400).json({
        success: false,
        message:
          "All password fields are required",
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message:
          "New password must contain at least 6 characters",
      });
    }

    if (
      newPassword !==
      confirmPassword
    ) {
      return res.status(400).json({
        success: false,
        message:
          "New passwords do not match",
      });
    }

    const user =
      await User.findById(
        req.user.userId
      ).select("+password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const passwordMatches =
      await bcrypt.compare(
        currentPassword,
        user.password
      );

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message:
          "Current password is incorrect",
      });
    }

    user.password =
      await bcrypt.hash(
        newPassword,
        10
      );

    await user.save();

    return res.status(200).json({
      success: true,
      message:
        "Password changed successfully",
    });
  } catch (error) {
    console.error(
      "Change password error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to change password",
    });
  }
};

const deleteAccount = async (
  req,
  res
) => {
  try {
    const { password } = req.body;

    if (!password) {
      return res.status(400).json({
        success: false,
        message:
          "Password is required",
      });
    }

    const user =
      await User.findById(
        req.user.userId
      ).select("+password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const passwordMatches =
      await bcrypt.compare(
        password,
        user.password
      );

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message:
          "Password is incorrect",
      });
    }

    await deleteUserSettings(
      req.user.userId
    );

    await User.findByIdAndDelete(
      req.user.userId
    );

    return res.status(200).json({
      success: true,
      message:
        "Account deleted successfully",
    });
  } catch (error) {
    console.error(
      "Delete account error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to delete account",
    });
  }
};

module.exports = {
  getSettings,
  updateProfile,
  updatePreferences,
  changePassword,
  deleteAccount,
};