const {
  getTaskStatusData,
  getProjectStatusData,
  getMonthlyTaskData,
  getEmployeePerformanceData,
  getReportSummaryData,
  getDashboardReportData,
} = require("./report.service");

/*
|--------------------------------------------------------------------------
| Dashboard report
|--------------------------------------------------------------------------
*/

const getDashboardReport = async (req, res) => {
  try {
    const report = await getDashboardReportData(req.user);

    return res.status(200).json({
      success: true,
      report,
    });
  } catch (error) {
    console.error("Dashboard report error:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message:
        error.message || "Unable to generate dashboard report",
    });
  }
};

/*
|--------------------------------------------------------------------------
| Task Status Report
|--------------------------------------------------------------------------
*/

const getTaskStatusReport = async (
  req,
  res
) => {
  try {
    const data =
      await getTaskStatusData(req.user);

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    console.error(
      "Task Status Report Error:",
      error
    );

    return res
      .status(error.statusCode || 500)
      .json({
        success: false,
        message:
          error.message ||
          "Unable to generate task status report",
      });
  }
};

/*
|--------------------------------------------------------------------------
| Project Status Report
|--------------------------------------------------------------------------
*/

const getProjectStatusReport = async (
  req,
  res
) => {
  try {
    const data =
      await getProjectStatusData(
        req.user
      );

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    console.error(
      "Project Status Report Error:",
      error
    );

    return res
      .status(error.statusCode || 500)
      .json({
        success: false,
        message:
          error.message ||
          "Unable to generate project status report",
      });
  }
};

/*
|--------------------------------------------------------------------------
| Monthly Task Report
|--------------------------------------------------------------------------
*/

const getMonthlyTaskReport = async (
  req,
  res
) => {
  try {
    const data =
      await getMonthlyTaskData(
        req.user
      );

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    console.error(
      "Monthly Task Report Error:",
      error
    );

    return res
      .status(error.statusCode || 500)
      .json({
        success: false,
        message:
          error.message ||
          "Unable to generate monthly task report",
      });
  }
};

/*
|--------------------------------------------------------------------------
| Employee Performance Report
|--------------------------------------------------------------------------
*/

const getEmployeePerformanceReport =
  async (req, res) => {
    try {
      const data =
        await getEmployeePerformanceData(
          req.user
        );

      return res.status(200).json({
        success: true,
        data,
      });
    } catch (error) {
      console.error(
        "Employee Performance Report Error:",
        error
      );

      return res
        .status(
          error.statusCode || 500
        )
        .json({
          success: false,
          message:
            error.message ||
            "Unable to generate employee performance report",
        });
    }
  };

/*
|--------------------------------------------------------------------------
| Dashboard Summary Report
|--------------------------------------------------------------------------
*/

const getReportSummary = async (
  req,
  res
) => {
  try {
    const data =
      await getReportSummaryData(
        req.user
      );

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    console.error(
      "Report Summary Error:",
      error
    );

    return res
      .status(error.statusCode || 500)
      .json({
        success: false,
        message:
          error.message ||
          "Unable to generate report summary",
      });
  }
};

module.exports = {
  getDashboardReport,
  getTaskStatusReport,
  getProjectStatusReport,
  getMonthlyTaskReport,
  getEmployeePerformanceReport,
  getReportSummary,
};