const TestCase = require("./testcase.model");
const access = require("../utils/access");
const { nextId } = require("../utils/nextId");
const { createService } = require("../utils/workItem");

const service = createService({
  Model: TestCase,
  page: "testCases",
  name: "test case",
  type: "testcase",
  path: "/test-cases",
  titleField: "scenario",
  idField: "testCaseId",
  ownerField: "createdBy",
  makeId: ({ project }) =>
    nextId({
      key: `testcase:${project}`,
      prefix: "TC",
      pad: 3,
      Model: TestCase,
      field: "testCaseId",
      filter: { project },
    }),
  populate: [{ path: "story", select: "storyId title status" }],
  searchFields: ["testCaseId", "scenario", "steps", "expectedResult"],
  filterFields: ["status"],
  sort: { testCaseId: 1 },
});

// Anyone who can open a test case can record a run
const changeStatus = async (id, { status, actualResult, note }, user) => {
  const testCase = await service.load(id, user);

  testCase.history.push({
    action: "Test run",
    from: testCase.status,
    to: status,
    note,
    by: access.userIdOf(user),
  });
  testCase.status = status;
  if (actualResult !== undefined) testCase.actualResult = actualResult;
  await testCase.save();

  return service.full(testCase._id);
};

module.exports = { ...service, changeStatus };
