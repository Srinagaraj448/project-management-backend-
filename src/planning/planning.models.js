const mongoose = require("mongoose");
const { ref } = require("../utils/workItem");

const PLAN_STATUSES = ["Planned", "Active", "Completed"];

const fields = {
  name: { type: String, required: true, trim: true },
  goal: { type: String, trim: true, default: "" },
  status: { type: String, enum: PLAN_STATUSES, default: "Planned" },
  startDate: { type: Date, default: null },
  endDate: { type: Date, default: null },
  project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true },
  createdBy: ref("User"),
};

const releaseSchema = new mongoose.Schema(fields, { timestamps: true });
// A sprint is a short period of work, usually part of a release
const sprintSchema = new mongoose.Schema(
  { ...fields, release: ref("Release") },
  { timestamps: true }
);

releaseSchema.index({ project: 1, name: 1 }, { unique: true });
sprintSchema.index({ project: 1, name: 1 }, { unique: true });

module.exports = {
  PLAN_STATUSES,
  Release: mongoose.models.Release || mongoose.model("Release", releaseSchema),
  Sprint: mongoose.models.Sprint || mongoose.model("Sprint", sprintSchema),
};
