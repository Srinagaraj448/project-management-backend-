const mongoose = require("mongoose");

const uploadSchema =
  new mongoose.Schema(
    {
      originalName: {
        type: String,
        required: true,
        trim: true,
      },

      fileName: {
        type: String,
        required: true,
        unique: true,
      },

      mimeType: {
        type: String,
        required: true,
      },

      size: {
        type: Number,
        required: true,
      },

      path: {
        type: String,
        required: true,
      },

      url: {
        type: String,
        required: true,
      },

      uploadedBy: {
        type:
          mongoose.Schema.Types.ObjectId,

        ref: "User",
        required: true,
      },
    },
    {
      timestamps: true,
    }
  );

module.exports = mongoose.model(
  "Upload",
  uploadSchema
);