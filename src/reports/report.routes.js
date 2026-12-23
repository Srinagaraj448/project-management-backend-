const express = require("express");

const {
  getTaskStatusReport,
  getProjectStatusReport,
  getMonthlyTaskReport,
  getEmployeePerformanceReport,
  getReportSummary,
  getDashboardReport,
} = require("./report.controller");

const {
  protect,
} = require("../auth/auth.middleware");

const { handle } = require("../utils/workItem");
const { getQualityReport } = require("./quality.service");

const router = express.Router();

router.use(protect);

router.get("/dashboard", getDashboardReport);

router.get(
  "/quality",
  handle(async (req) => ({
    report: await getQualityReport(req.user, req.query.project),
  }))
);
router.get("/task-status", getTaskStatusReport);
router.get("/project-status", getProjectStatusReport);
router.get("/monthly-tasks", getMonthlyTaskReport);
router.get("/employee-performance", getEmployeePerformanceReport);
router.get("/summary", getReportSummary);

module.exports = router;