const mongoose = require("mongoose");

const Task = require("../tasks/task.model");
const Project = require("../projects/project.model");
const User = require("../users/user.model");
const access = require("../utils/access");

/*
|--------------------------------------------------------------------------
| Helper: Get logged-in user ID
|--------------------------------------------------------------------------
*/

const getCurrentUserId = (currentUser) => {
  return (
    currentUser?.userId ||
    currentUser?.id ||
    currentUser?._id
  );
};

/*
|--------------------------------------------------------------------------
| Helper: Create task filter
|--------------------------------------------------------------------------
|
| Same visibility rules as the task list.
|--------------------------------------------------------------------------
*/

const createTaskFilter = (currentUser) =>
  access.visibleFilter(currentUser, "tasks");

/*
|--------------------------------------------------------------------------
| Helper: Create project filter
|--------------------------------------------------------------------------
|
| Same visibility rules as the project list.
|--------------------------------------------------------------------------
*/

const createProjectFilter = (currentUser) =>
  access.projectFilter(currentUser);

/*
|--------------------------------------------------------------------------
| Task status report
|--------------------------------------------------------------------------
*/

const getTaskStatusData = async (
  currentUser
) => {
  const filter =
    await createTaskFilter(currentUser);

  const result = await Task.aggregate([
    {
      $match: filter,
    },
    {
      $group: {
        _id: "$status",
        count: {
          $sum: 1,
        },
      },
    },
    {
      $project: {
        _id: 0,
        status: "$_id",
        count: 1,
      },
    },
  ]);

  const statuses = [
    "Pending",
    "In Progress",
    "Completed",
  ];

  return statuses.map((status) => {
    const found = result.find(
      (item) =>
        item.status === status
    );

    return {
      status,
      count: found?.count || 0,
    };
  });
};

/*
|--------------------------------------------------------------------------
| Project status report
|--------------------------------------------------------------------------
*/

const getProjectStatusData = async (
  currentUser
) => {
  const filter =
    createProjectFilter(currentUser);

  const result =
    await Project.aggregate([
      {
        $match: filter,
      },
      {
        $group: {
          _id: "$status",
          count: {
            $sum: 1,
          },
        },
      },
      {
        $project: {
          _id: 0,
          status: "$_id",
          count: 1,
        },
      },
      {
        $sort: {
          status: 1,
        },
      },
    ]);

  return result;
};

/*
|--------------------------------------------------------------------------
| Monthly completed-task report
|--------------------------------------------------------------------------
|
| Returns the last 12 months.
|--------------------------------------------------------------------------
*/

const getMonthlyTaskData = async (
  currentUser
) => {
  const filter = {
    ...(await createTaskFilter(currentUser)),
    status: "Completed",
  };

  const currentDate =
    new Date();

  const startDate = new Date(
    currentDate.getFullYear(),
    currentDate.getMonth() - 11,
    1
  );

  filter.updatedAt = {
    $gte: startDate,
  };

  const result = await Task.aggregate([
    {
      $match: filter,
    },
    {
      $group: {
        _id: {
          year: {
            $year: "$updatedAt",
          },
          month: {
            $month: "$updatedAt",
          },
        },
        completedTasks: {
          $sum: 1,
        },
      },
    },
    {
      $sort: {
        "_id.year": 1,
        "_id.month": 1,
      },
    },
  ]);

  const monthNames = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];

  const monthlyData = [];

  for (
    let index = 11;
    index >= 0;
    index -= 1
  ) {
    const date = new Date(
      currentDate.getFullYear(),
      currentDate.getMonth() -
        index,
      1
    );

    const year =
      date.getFullYear();

    const month =
      date.getMonth() + 1;

    const found = result.find(
      (item) =>
        item._id.year === year &&
        item._id.month === month
    );

    monthlyData.push({
      month:
        `${monthNames[month - 1]} ${year}`,

      completedTasks:
        found?.completedTasks || 0,
    });
  }

  return monthlyData;
};

/*
|--------------------------------------------------------------------------
| Employee performance report
|--------------------------------------------------------------------------
|
| Counts completed tasks grouped by assigned employee.
|--------------------------------------------------------------------------
*/

const getEmployeePerformanceData =
  async (currentUser) => {
    const filter = {
      isDeleted: { $ne: true },
      status: "Completed",
      assignedTo: {
        $ne: null,
      },
    };

    const currentUserId =
      getCurrentUserId(currentUser);

    if (
      currentUser?.role ===
        "employee" ||
      currentUser?.role ===
        "user"
    ) {
      filter.assignedTo =
        new mongoose.Types.ObjectId(
          currentUserId
        );
    }

    return Task.aggregate([
      {
        $match: filter,
      },
      {
        $group: {
          _id: "$assignedTo",

          completedTasks: {
            $sum: 1,
          },
        },
      },
      {
        $lookup: {
          from: "users",

          localField: "_id",

          foreignField: "_id",

          as: "employee",
        },
      },
      {
        $unwind: {
          path: "$employee",
          preserveNullAndEmptyArrays:
            false,
        },
      },
      {
        $project: {
          _id: 0,

          employeeId:
            "$employee._id",

          employeeName:
            "$employee.name",

          employeeEmail:
            "$employee.email",

          completedTasks: 1,
        },
      },
      {
        $sort: {
          completedTasks: -1,
          employeeName: 1,
        },
      },
    ]);
  };

/*
|--------------------------------------------------------------------------
| Report summary
|--------------------------------------------------------------------------
*/

const getDashboardReportData = async (
  currentUser
) => {
  const taskFilter =
    await createTaskFilter(currentUser);

  const projectFilter =
    createProjectFilter(currentUser);

  const role = currentUser?.role;

  const [
    totalProjects,
    newProjects,
    activeProjects,
    completedProjects,
    totalTasks,
    pendingTasks,
    inProgressTasks,
    completedTasks,
    totalUsers,
    activeUsers,
  ] = await Promise.all([
    Project.countDocuments(projectFilter),

    Project.countDocuments({
      ...projectFilter,
      status: "New",
    }),

    Project.countDocuments({
      ...projectFilter,
      status: "In Progress",
    }),

    Project.countDocuments({
      ...projectFilter,
      status: "Completed",
    }),

    Task.countDocuments(taskFilter),

    Task.countDocuments({
      ...taskFilter,
      status: "Pending",
    }),

    Task.countDocuments({
      ...taskFilter,
      status: "In Progress",
    }),

    Task.countDocuments({
      ...taskFilter,
      status: "Completed",
    }),

    role === "admin" || role === "manager"
      ? User.countDocuments()
      : 0,

    role === "admin" || role === "manager"
      ? User.countDocuments({ isActive: true })
      : 0,
  ]);

  return {
    totalProjects,
    newProjects,
    activeProjects,
    completedProjects,
    totalTasks,
    pendingTasks,
    inProgressTasks,
    completedTasks,
    totalUsers,
    activeUsers,
  };
};

const getReportSummaryData = async (
  currentUser
) => {
  const taskFilter =
    await createTaskFilter(currentUser);

  const projectFilter =
    createProjectFilter(currentUser);

  const [
    totalTasks,
    pendingTasks,
    inProgressTasks,
    completedTasks,
    totalProjects,
  ] = await Promise.all([
    Task.countDocuments(
      taskFilter
    ),

    Task.countDocuments({
      ...taskFilter,
      status: "Pending",
    }),

    Task.countDocuments({
      ...taskFilter,
      status: "In Progress",
    }),

    Task.countDocuments({
      ...taskFilter,
      status: "Completed",
    }),

    Project.countDocuments(
      projectFilter
    ),
  ]);

  return {
    totalTasks,
    pendingTasks,
    inProgressTasks,
    completedTasks,
    totalProjects,
  };
};

/*
|--------------------------------------------------------------------------
| Export service functions
|--------------------------------------------------------------------------
*/

module.exports = {
  getDashboardReportData,
  getTaskStatusData,
  getProjectStatusData,
  getMonthlyTaskData,
  getEmployeePerformanceData,
  getReportSummaryData,
};