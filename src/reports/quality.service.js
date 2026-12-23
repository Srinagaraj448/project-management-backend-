const mongoose = require("mongoose");

const Defect = require("../defects/defect.model");
const TestCase = require("../testcases/testcase.model");
const access = require("../utils/access");

const { SEVERITIES, DEFECT_STATUSES, CLOSED_STATUSES } = Defect;
const { TEST_STATUSES } = TestCase;

// Every known value, including those with no records
const fill = (names, rows) =>
  names.map((name) => ({
    name,
    count: rows.find((row) => row._id === name)?.count || 0,
  }));

const countBy = (field) => ({ $group: { _id: `$${field}`, count: { $sum: 1 } } });

const nameOf = (collection, fallback) => [
  { $lookup: { from: collection, localField: "_id", foreignField: "_id", as: "found" } },
  { $set: { name: { $ifNull: [{ $first: "$found.name" }, fallback] } } },
  { $unset: "found" },
];

// Defect and test numbers, limited to what the person can see
const getQualityReport = async (user, projectId) => {
  const [defects, tests] = await Promise.all([
    access.visibleFilter(user, "defects", "reportedBy"),
    access.visibleFilter(user, "testCases"),
  ]);

  if (projectId) {
    access.checkObjectId(projectId, "Invalid project filter");
    const project = { project: new mongoose.Types.ObjectId(String(projectId)) };
    defects.$and = [...(defects.$and || []), project];
    tests.$and = [...(tests.$and || []), project];
  }

  const open = { ...defects, status: { $nin: CLOSED_STATUSES } };

  const [bySeverity, byStatus, byAssignee, results, byModule] = await Promise.all([
    Defect.aggregate([{ $match: open }, countBy("severity")]),
    Defect.aggregate([{ $match: defects }, countBy("status")]),
    Defect.aggregate([
      { $match: open },
      countBy("assignedTo"),
      ...nameOf("users", "Unassigned"),
      { $sort: { count: -1, name: 1 } },
      { $limit: 10 },
    ]),
    TestCase.aggregate([{ $match: tests }, countBy("status")]),
    TestCase.aggregate([
      { $match: tests },
      {
        $group: {
          _id: "$module",
          total: { $sum: 1 },
          pass: { $sum: { $cond: [{ $eq: ["$status", "Pass"] }, 1, 0] } },
          fail: { $sum: { $cond: [{ $eq: ["$status", "Fail"] }, 1, 0] } },
        },
      },
      ...nameOf("modules", "No module"),
      { $set: { other: { $subtract: ["$total", { $add: ["$pass", "$fail"] }] } } },
      { $sort: { fail: -1, total: -1, name: 1 } },
    ]),
  ]);

  const testResults = fill(TEST_STATUSES, results);
  const count = (name) => testResults.find((row) => row.name === name).count;
  const judged = count("Pass") + count("Fail");

  return {
    openDefects: bySeverity.reduce((sum, row) => sum + row.count, 0),
    totalDefects: byStatus.reduce((sum, row) => sum + row.count, 0),
    totalTests: testResults.reduce((sum, row) => sum + row.count, 0),
    // Passed out of tests that have a clear result
    passRate: judged ? Math.round((count("Pass") / judged) * 1000) / 10 : null,
    defectsBySeverity: fill(SEVERITIES, bySeverity),
    defectsByStatus: fill(DEFECT_STATUSES, byStatus),
    defectsByAssignee: byAssignee.map(({ name, count: total }) => ({ name, count: total })),
    testResults,
    resultsByModule: byModule.map(({ name, total, pass, fail, other }) => ({
      name,
      total,
      pass,
      fail,
      other,
    })),
  };
};

module.exports = { getQualityReport };
