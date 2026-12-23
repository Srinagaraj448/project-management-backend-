const mongoose = require("mongoose");
const { baseFields, ref } = require("../utils/workItem");
const { extraFields } = require("../utils/workExtras");

const STATUSES = ["New", "In Progress", "Done"];

// Something the product can do. Part of an epic, made of user stories
const schema = new mongoose.Schema(
  {
    ...baseFields,
    ...extraFields,
    featureId: { type: String, unique: true, sparse: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: "" },
    priority: { type: String, enum: ["Low", "Medium", "High"], default: "Medium" },
    status: { type: String, enum: STATUSES, default: "New" },
    epic: ref("Epic"),
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

schema.index({ project: 1, status: 1 });
schema.index({ assignedTo: 1 });

const Feature = mongoose.models.Feature || mongoose.model("Feature", schema);

module.exports = Feature;
module.exports.STATUSES = STATUSES;
