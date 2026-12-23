const {
  projectFilter: visibleProjects,
  visibleFilter,
} = require("../utils/access");

const User = require("../users/user.model");
const Project = require("../projects/project.model");
const Task = require("../tasks/task.model");

// Create the last seven calendar days
const getLastSevenDays = () => {
  const days = [];

  for (let index = 6; index >= 0; index--) {
    const date = new Date();

    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - index);

    days.push(date);
  }

  return days;
};

// Dashboard API
const getDashboardData = async (req, res) => {
  try {
    const userId = req.user.id;
    const role = req.user.role;

    const currentUser = await User.findById(userId).select(
      "name email role isActive createdAt"
    );

    if (!currentUser) {
      return res.status(404).json({
        success: false,
        message: "Logged-in user was not found",
      });
    }

    // The same visibility rules as the lists
    const projectFilter = visibleProjects(req.user);
    const taskFilter = await visibleFilter(
      req.user,
      "tasks"
    );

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

      recentProjects,
      recentTasks,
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
        : Promise.resolve(0),

      role === "admin" || role === "manager"
        ? User.countDocuments({
            isActive: true,
          })
        : Promise.resolve(0),

      Project.find(projectFilter)
        .populate("createdBy", "name email role")
        .sort({
          createdAt: -1,
        })
        .limit(5),

      Task.find(taskFilter)
        .populate("project", "name status")
        .populate("assignedTo", "name email role")
        .sort({
          createdAt: -1,
        })
        .limit(5),
    ]);

    const lastSevenDays = getLastSevenDays();

    const startDate = new Date(lastSevenDays[0]);

    const completedTaskRecords = await Task.find({
      ...taskFilter,
      status: "Completed",
      updatedAt: {
        $gte: startDate,
      },
    }).select("updatedAt");

    const weeklyCompletedTasks = lastSevenDays.map((day) => {
      const nextDay = new Date(day);

      nextDay.setDate(nextDay.getDate() + 1);

      const completed = completedTaskRecords.filter((task) => {
        const updatedAt = new Date(task.updatedAt);

        return updatedAt >= day && updatedAt < nextDay;
      }).length;

      return {
        day: day.toLocaleDateString("en-US", {
          weekday: "short",
        }),
        date: day.toISOString(),
        completed,
      };
    });

  return res.status(200).json({
      success: true,
      dashboard: {
        currentUser,

        summary: {
          totalProjects,
          totalTasks,
          completedTasks,
          totalUsers,
          activeUsers,
        },

        projectStatus: {
          new: newProjects,
          inProgress: activeProjects,
          completed: completedProjects,
        },

        taskStatus: {
          pending: pendingTasks,
          inProgress: inProgressTasks,
          completed: completedTasks,
        },

        weeklyCompletedTasks,
        recentProjects,
        recentTasks,
      },
    });
  } catch (error) {
    console.error("Dashboard error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to load dashboard data",
    });
  }
};

module.exports = {
  getDashboardData,
};