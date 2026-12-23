const mongoose = require("mongoose");

const settingsSchema =
  new mongoose.Schema(
    {
      user: {
        type:
          mongoose.Schema.Types.ObjectId,

        ref: "User",
        required: true,
        unique: true,
      },

      appearance: {
        theme: {
          type: String,
          enum: ["light", "dark"],
          default: "light",
        },

        sidebarCollapsed: {
          type: Boolean,
          default: false,
        },
      },

      notifications: {
        emailNotifications: {
          type: Boolean,
          default: true,
        },

        browserNotifications: {
          type: Boolean,
          default: true,
        },

        taskReminders: {
          type: Boolean,
          default: true,
        },
      },

      preferences: {
        language: {
          type: String,
          default: "English",
        },

        timeZone: {
          type: String,
          default: "Asia/Kolkata",
        },

        dateFormat: {
          type: String,

          enum: [
            "DD/MM/YYYY",
            "MM/DD/YYYY",
            "YYYY-MM-DD",
          ],

          default: "DD/MM/YYYY",
        },
      },
    },
    {
      timestamps: true,
    }
  );

module.exports = mongoose.model(
  "Settings",
  settingsSchema
);