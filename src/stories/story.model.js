const mongoose = require("mongoose");
const { baseFields, ref } = require("../utils/workItem");
const { extraFields, word } = require("../utils/workExtras");

const STORY_STATUSES = [
  "Backlog",
  "Ready",
  "Dev In Progress",
  "Dev Completed",
  "QA In Progress",
  "In Review",
  "Done",
];

const STORY_TYPES = ["Normal", "Technical", "Spike", "Enhancement"];
const DEPLOYMENT_STATUSES = ["Not Deployed", "Scheduled", "Deployed", "Rolled Back"];

const storySchema = new mongoose.Schema(
  {
    ...baseFields,
    ...extraFields,
    storyId: { type: String, unique: true, sparse: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: "" },
    acceptanceCriteria: { type: String, trim: true, default: "" },
    priority: { type: String, enum: ["Low", "Medium", "High"], default: "Medium" },
    status: { type: String, enum: STORY_STATUSES, default: "Backlog" },
    storyPoints: { type: Number, min: 0, max: 100, default: null },
    epic: ref("Epic"),
    feature: ref("Feature"),
    associatedStory: ref("Story"),
    impactedStory: ref("Story"),
    version: { ...word, default: "v1.0" },
    type: { type: String, enum: STORY_TYPES, default: "Normal" },
    deploymentStatus: { type: String, enum: ["", ...DEPLOYMENT_STATUSES], default: "" },
    plannedDeploymentDate: { type: Date, default: null },
    actualDeploymentDate: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

storySchema.index({ project: 1, status: 1 });
storySchema.index({ assignedTo: 1 });

// Stories saved before development and testing had their own status
storySchema.post("init", (story) => {
  if (story.status === "In Progress") story.status = "Dev In Progress";
});

const Story = mongoose.models.Story || mongoose.model("Story", storySchema);

module.exports = Story;
module.exports.STORY_STATUSES = STORY_STATUSES;
module.exports.STORY_TYPES = STORY_TYPES;
module.exports.DEPLOYMENT_STATUSES = DEPLOYMENT_STATUSES;
