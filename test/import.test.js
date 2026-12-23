const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const ExcelJS = require("exceljs");
const fs = require("fs");

const { start, stop, person } = require("./helpers");

const HEADINGS = ["TC ID", "Module", "Test Scenario", "Test Steps", "Expected Result", "Actual Result", "Status", "Comments"];
let admin, user;

const sheet = async (rows, headings = HEADINGS) => {
  const book = new ExcelJS.Workbook();
  book.addWorksheet("Cases").addRows([headings, ...rows]);
  return Buffer.from(await book.xlsx.writeBuffer());
};
const newProject = async (name) =>
  (await admin.post("/projects").send({ name, description: "x" })).body.project._id;
const send = (who, project, file, confirm) =>
  who.post("/testcases/import").field("project", project).field("confirm", String(Boolean(confirm))).attach("file", file, "cases.xlsx");

before(async () => {
  await start();
  admin = await person("Admin", "admin");
  user = await person("User");
});
after(stop);

test("preview saves nothing, confirm saves, a second import adds nothing", async () => {
  const project = await newProject("Import");
  const file = await sheet([
    ["TC001", "Login", "Open login", "Open", "Opens", "Opened", "PASS", "ok"],
    ["TC005", "login", "Bad login", "Type", "Error", "Crash", "FAIL", "crashed"],
    ["TC005", "Login", "Twice", "", "", "", "PASS", ""],
    ["TC006", "Home", "Odd status", "", "", "", "Maybe", ""],
    ["TC007", "", "No module", "", "", "", "", ""],
  ]);

  const preview = (await send(admin, project, file).expect(200)).body.result;
  assert.deepEqual([preview.testCases, preview.modules, preview.defects, preview.errors.length], [3, 1, 1, 2]);
  assert.equal((await admin.get(`/testcases?project=${project}`)).body.items.length, 0);

  await send(admin, project, file, true).expect(200);
  const defects = (await admin.get(`/defects?project=${project}`)).body.items;
  assert.equal(defects.length, 1);
  assert.equal(defects[0].testCase.testCaseId, "TC005");
  assert.equal(defects[0].assignedTo, null);

  const again = (await send(admin, project, file, true).expect(200)).body.result;
  assert.deepEqual([again.testCases, again.defects, again.skipped], [0, 0, 3]);

  const next = await admin.post("/testcases").send({ scenario: "Made by hand", project }).expect(201);
  assert.equal(next.body.item.testCaseId, "TC008");
});

test("wrong files and people are refused", async () => {
  const project = await newProject("Refuse");
  await send(admin, project, await sheet([["1"]], ["Something"])).expect(400);
  await send(admin, project, Buffer.from("not excel")).expect(400);
  await send(user, project, await sheet([])).expect(403);
});

const REAL = process.env.ARKASERVE_XLSX;
test("the real ArkaServe file", { skip: !REAL }, async () => {
  const project = await newProject("ArkaServe");
  const result = (await send(admin, project, fs.readFileSync(REAL), true).expect(200)).body.result;
  assert.deepEqual(result.errors, []);
  assert.deepEqual([result.testCases, result.modules, result.defects], [81, 17, 2]);

  const defects = (await admin.get(`/defects?project=${project}`)).body.items;
  assert.deepEqual(defects.map((d) => d.testCase.testCaseId).sort(), ["TC053", "TC055"]);

  const again = (await send(admin, project, fs.readFileSync(REAL), true)).body.result;
  assert.deepEqual([again.testCases, again.skipped], [0, 81]);

  const report = (await admin.get(`/reports/quality?project=${project}`)).body.report;
  assert.deepEqual([report.totalTests, report.openDefects, report.passRate], [81, 2, 97.3]);
});
