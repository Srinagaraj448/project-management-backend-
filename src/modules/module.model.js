const mongoose = require("mongoose");

// A module is a part of a project, such as "Login" or "Full Mock Test"
const moduleSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Module name is required"],
      trim: true,
    },
    description: { type: String, trim: true, default: "" },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

moduleSchema.index({ project: 1, name: 1 }, { unique: true });

module.exports =
  mongoose.models.Module || mongoose.model("Module", moduleSchema);
