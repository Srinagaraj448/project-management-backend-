const ExcelJS = require("exceljs");

const TestCase = require("./testcase.model");
const Module = require("../modules/module.model");
const Defect = require("../defects/defect.model");
const { makeDefectId } = require("../defects/defect.service");
const access = require("../utils/access");
const httpError = require("../utils/httpError");
const { raiseCounter, numberOf } = require("../utils/nextId");

const MAX_ROWS = 5000;

// Excel heading -> field
const COLUMNS = {
  "tc id": "testCaseId",
  module: "module",
  "test scenario": "scenario",
  "test steps": "steps",
  "expected result": "expectedResult",
  "actual result": "actualResult",
  status: "status",
  comments: "comments",
};
const REQUIRED = ["tc id", "test scenario"];

const STATUSES = {
  "": "Not Run",
  "not run": "Not Run",
  pass: "Pass",
  passed: "Pass",
  fail: "Fail",
  failed: "Fail",
  "needs review": "Needs Review",
  "not available": "Not Available",
};

const readRows = async (buffer) => {
  const workbook = new ExcelJS.Workbook();

  try {
    await workbook.xlsx.load(buffer);
  } catch {
    throw httpError(400, "This file could not be read. Save it as .xlsx and try again");
  }

  const sheet = workbook.worksheets[0];
  if (!sheet) throw httpError(400, "The Excel file has no sheets");
  if (sheet.rowCount > MAX_ROWS + 1) {
    throw httpError(400, `The sheet has more than ${MAX_ROWS} rows`);
  }

  const cellText = (cell) => String(cell.text ?? "").trim();
  const columns = {};

  sheet.getRow(1).eachCell((cell, index) => {
    const field = COLUMNS[cellText(cell).toLowerCase()];
    if (field) columns[field] = index;
  });

  const missing = REQUIRED.filter((heading) => !columns[COLUMNS[heading]]);
  if (missing.length) {
    throw httpError(
      400,
      `The first row must contain these headings: ${Object.keys(COLUMNS).join(", ")}. Missing: ${missing.join(", ")}`
    );
  }

  const rows = [];

  sheet.eachRow((row, number) => {
    if (number === 1) return;

    const values = { row: number };
    Object.entries(columns).forEach(([field, index]) => {
      values[field] = cellText(row.getCell(index));
    });

    if (Object.keys(columns).some((field) => values[field])) rows.push(values);
  });

  return rows;
};

/*
| Without confirm this only counts what would happen.
| IDs already in the project are skipped, so importing twice is safe.
*/
const importTestCases = async ({ buffer, project, confirm }, user) => {
  await access.checkProjectAccess(project, user);

  const rows = await readRows(buffer);
  const existing = new Set(
    await TestCase.find({ project, isDeleted: false }).distinct("testCaseId")
  );
  const modules = new Map(
    (await Module.find({ project })).map((item) => [item.name.toLowerCase(), item._id])
  );

  const errors = [];
  const accepted = [];
  const newModules = new Map();
  const seen = new Set();
  let skipped = 0;

  for (const row of rows) {
    const status = STATUSES[(row.status || "").toLowerCase()];
    let problem = "";

    if (!row.testCaseId) problem = "TC ID is empty";
    else if (!row.scenario) problem = "Test Scenario is empty";
    else if (seen.has(row.testCaseId)) problem = `${row.testCaseId} is in the file twice`;
    else if (!status) problem = `Unknown status "${row.status}"`;

    if (problem) {
      errors.push({ row: row.row, message: problem });
      continue;
    }

    seen.add(row.testCaseId);

    if (existing.has(row.testCaseId)) {
      skipped += 1;
      continue;
    }

    const key = (row.module || "").toLowerCase();
    if (key && !modules.has(key) && !newModules.has(key)) newModules.set(key, row.module);

    accepted.push({ ...row, status, moduleKey: key });
  }

  const failed = accepted.filter((row) => row.status === "Fail");
  const summary = {
    confirmed: Boolean(confirm),
    total: rows.length,
    testCases: accepted.length,
    modules: newModules.size,
    defects: failed.length,
    skipped,
    errors,
    sample: accepted.slice(0, 5).map(({ testCaseId, module, scenario, status }) => ({
      testCaseId,
      module,
      scenario,
      status,
    })),
  };

  if (!confirm || !accepted.length) return summary;

  const me = access.userIdOf(user);

  for (const [key, name] of newModules) {
    const created = await Module.create({ name, project, createdBy: me });
    modules.set(key, created._id);
  }

  const saved = await TestCase.insertMany(
    accepted.map((row) => ({
      testCaseId: row.testCaseId,
      scenario: row.scenario,
      steps: row.steps,
      expectedResult: row.expectedResult,
      actualResult: row.actualResult,
      comments: row.comments,
      status: row.status,
      module: modules.get(row.moduleKey) || null,
      project,
      createdBy: me,
      history: [{ action: "Imported from Excel", to: row.status, by: me }],
    }))
  );

  await raiseCounter(
    `testcase:${project}`,
    Math.max(...[...existing, ...seen].map(numberOf))
  );

  for (const testCase of saved.filter((item) => item.status === "Fail")) {
    await Defect.create({
      defectId: await makeDefectId(),
      title: testCase.scenario,
      description: testCase.comments,
      stepsToReproduce: testCase.steps,
      expectedResult: testCase.expectedResult,
      actualResult: testCase.actualResult,
      project,
      module: testCase.module,
      testCase: testCase._id,
      reportedBy: me,
      history: [{ action: "Created", note: `From failed test ${testCase.testCaseId}`, by: me }],
    });
  }

  return summary;
};

module.exports = { importTestCases };
