const mongoose = require("mongoose");
const { baseFields } = require("../utils/workItem");
const { extraFields } = require("../utils/workExtras");

const STATUSES = ["New", "In Progress", "Done"];

// A large goal, made of features and user stories
const schema = new mongoose.Schema(
  {
    ...baseFields,
    ...extraFields,
    epicId: { type: String, unique: true, sparse: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: "" },
    priority: { type: String, enum: ["Low", "Medium", "High"], default: "Medium" },
    status: { type: String, enum: STATUSES, default: "New" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

schema.index({ project: 1, status: 1 });
schema.index({ assignedTo: 1 });

const Epic = mongoose.models.Epic || mongoose.model("Epic", schema);

module.exports = Epic;
module.exports.STATUSES = STATUSES;
