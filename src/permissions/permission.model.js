const mongoose = require("mongoose");

const permissionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },

    permissions: {
      dashboard: {
        type: Boolean,
        default: true,
      },

      users: {
        type: Boolean,
        default: false,
      },

      projects: {
        type: Boolean,
        default: true,
      },

      tasks: {
        type: Boolean,
        default: true,
      },

      stories: {
        type: Boolean,
        default: true,
      },

      testCases: {
        type: Boolean,
        default: true,
      },

      defects: {
        type: Boolean,
        default: true,
      },

      reports: {
        type: Boolean,
        default: false,
      },

      settings: {
        type: Boolean,
        default: false,
      },

      accessManagement: {
        type: Boolean,
        default: false,
      },
    },
  },
  {
    timestamps: true,
  }
);

module.exports =
  mongoose.models.Permission ||
  mongoose.model("Permission", permissionSchema);