const mongoose = require("mongoose");
const { baseFields } = require("../utils/workItem");

const STORY_STATUSES = ["Backlog", "Ready", "In Progress", "In Review", "Done"];

const storySchema = new mongoose.Schema(
  {
    ...baseFields,
    storyId: { type: String, unique: true, sparse: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: "" },
    acceptanceCriteria: { type: String, trim: true, default: "" },
    priority: { type: String, enum: ["Low", "Medium", "High"], default: "Medium" },
    status: { type: String, enum: STORY_STATUSES, default: "Backlog" },
    storyPoints: { type: Number, min: 0, max: 100, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

storySchema.index({ project: 1, status: 1 });
storySchema.index({ assignedTo: 1 });

const Story = mongoose.models.Story || mongoose.model("Story", storySchema);

module.exports = Story;
module.exports.STORY_STATUSES = STORY_STATUSES;
