const mongoose = require("mongoose");
const { baseFields, ref } = require("../utils/workItem");

const DEFECT_STATUSES = [
  "New",
  "Assigned",
  "Resolved",
  "Fixed",
  "Closed",
  "Duplicate",
  "Rejected",
  "Deferred",
  "Not a Defect",
  "Reopened",
];

// Statuses that need no more work
const CLOSED_STATUSES = ["Closed", "Duplicate", "Rejected", "Not a Defect"];
const SEVERITIES = ["Critical", "Major", "Minor", "Trivial"];

const person = { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true };

const defectSchema = new mongoose.Schema(
  {
    ...baseFields,
    defectId: { type: String, unique: true, sparse: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: "" },
    stepsToReproduce: { type: String, trim: true, default: "" },
    expectedResult: { type: String, trim: true, default: "" },
    actualResult: { type: String, trim: true, default: "" },
    severity: { type: String, enum: SEVERITIES, default: "Major" },
    priority: { type: String, enum: ["Low", "Medium", "High"], default: "Medium" },
    status: { type: String, enum: DEFECT_STATUSES, default: "New" },
    story: ref("Story"),
    testCase: ref("TestCase"),
    reportedBy: person,
    attachments: [
      {
        originalName: String,
        fileName: String,
        mimeType: String,
        kind: { type: String, enum: ["image", "video"] },
        size: Number,
        uploadedBy: person,
        uploadedAt: { type: Date, default: Date.now },
      },
    ],
    comments: [
      {
        text: { type: String, required: true, trim: true },
        by: person,
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

defectSchema.index({ project: 1, status: 1 });
defectSchema.index({ assignedTo: 1, status: 1 });

const Defect = mongoose.models.Defect || mongoose.model("Defect", defectSchema);

module.exports = Defect;
module.exports.DEFECT_STATUSES = DEFECT_STATUSES;
module.exports.CLOSED_STATUSES = CLOSED_STATUSES;
module.exports.SEVERITIES = SEVERITIES;
