const mongoose = require("mongoose");
const { baseFields, ref } = require("../utils/workItem");

const TEST_STATUSES = ["Not Run", "Pass", "Fail", "Needs Review", "Not Available"];

const testCaseSchema = new mongoose.Schema(
  {
    ...baseFields,
    testCaseId: { type: String, required: true, trim: true },
    scenario: { type: String, required: true, trim: true },
    steps: { type: String, trim: true, default: "" },
    expectedResult: { type: String, trim: true, default: "" },
    actualResult: { type: String, trim: true, default: "" },
    status: { type: String, enum: TEST_STATUSES, default: "Not Run" },
    comments: { type: String, trim: true, default: "" },
    story: ref("Story"),
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

// The same ID (TC001) may exist in different projects
testCaseSchema.index(
  { project: 1, testCaseId: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false } }
);
testCaseSchema.index({ assignedTo: 1 });

const TestCase =
  mongoose.models.TestCase || mongoose.model("TestCase", testCaseSchema);

module.exports = TestCase;
module.exports.TEST_STATUSES = TEST_STATUSES;
