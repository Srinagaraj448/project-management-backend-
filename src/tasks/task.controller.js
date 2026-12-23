const {
  createTask,
  findTasks,
  findTaskById,
  updateTaskById,
  deleteTaskById,
  updateTaskStatusById,
  updateTaskPriorityById,
  updateTaskAssigneeById,
} = require("./task.service");

/*
|--------------------------------------------------------------------------
| Create task
|--------------------------------------------------------------------------
*/

const addTask = async (req, res) => {
  try {
    const task = await createTask(
      req.body,
      req.user
    );

    return res.status(201).json({
      success: true,
      message: "Task created successfully",
      task,
    });
  } catch (error) {
    console.error(
      "Create task error:",
      error
    );

    return res
      .status(error.statusCode || 500)
      .json({
        success: false,
        message:
          error.message ||
          "Unable to create task",
      });
  }
};

/*
|--------------------------------------------------------------------------
| Get all tasks
|--------------------------------------------------------------------------
*/

const getTasks = async (req, res) => {
  try {
    const result = await findTasks(
      req.user,
      req.query
    );

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error(
      "Get tasks error:",
      error
    );

    return res
      .status(error.statusCode || 500)
      .json({
        success: false,
        message:
          error.message ||
          "Unable to get tasks",
      });
  }
};

/*
|--------------------------------------------------------------------------
| Get one task
|--------------------------------------------------------------------------
*/

const getTask = async (req, res) => {
  try {
    const task = await findTaskById(
      req.params.id,
      req.user
    );

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    return res.status(200).json({
      success: true,
      task,
    });
  } catch (error) {
    console.error(
      "Get task error:",
      error
    );

    return res
      .status(error.statusCode || 500)
      .json({
        success: false,
        message:
          error.message ||
          "Unable to get task",
      });
  }
};

/*
|--------------------------------------------------------------------------
| Update complete task
|--------------------------------------------------------------------------
*/

const updateTask = async (
  req,
  res
) => {
  try {
    if (
      req.user.role === "user" ||
      req.user.role === "employee"
    ) {
      return res.status(403).json({
        success: false,
        message:
          "Only admin or manager can update complete task details",
      });
    }

    const allowedFields = [
      "title",
      "description",
      "priority",
      "project",
      "assignedTo",
      "assignedDate",
      "startDate",
      "dueDate",
      "module",
      "story",
      "defect",
    ];

    const updateData = {};

    allowedFields.forEach((field) => {
      if (
        req.body[field] !== undefined
      ) {
        updateData[field] =
          req.body[field];
      }
    });

    const task = await updateTaskById(
      req.params.id,
      updateData,
      req.user
    );

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    return res.status(200).json({
      success: true,
      message:
        "Task updated successfully",
      task,
    });
  } catch (error) {
    console.error(
      "Update task error:",
      error
    );

    return res
      .status(error.statusCode || 500)
      .json({
        success: false,
        message:
          error.message ||
          "Unable to update task",
      });
  }
};

/*
|--------------------------------------------------------------------------
| Change task status
|--------------------------------------------------------------------------
*/

const changeTaskStatus = async (
  req,
  res
) => {
  try {
    const {
      status,
      reason = "",
    } = req.body;

    const task =
      await updateTaskStatusById(
        req.params.id,
        status,
        reason,
        req.user.userId,
        req.user
      );

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    return res.status(200).json({
      success: true,
      message:
        "Task status updated successfully",
      task,
    });
  } catch (error) {
    console.error(
      "Change status error:",
      error
    );

    return res
      .status(error.statusCode || 500)
      .json({
        success: false,
        message:
          error.message ||
          "Unable to change task status",
      });
  }
};

/*
|--------------------------------------------------------------------------
| Change task priority
|--------------------------------------------------------------------------
*/

const changeTaskPriority = async (
  req,
  res
) => {
  try {
    if (
      !["admin", "manager"].includes(
        req.user.role
      )
    ) {
      return res.status(403).json({
        success: false,
        message:
          "Only admin or manager can change task priority",
      });
    }

    const task =
      await updateTaskPriorityById(
        req.params.id,
        req.body.priority,
        req.user
      );

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    return res.status(200).json({
      success: true,
      message:
        "Task priority updated successfully",
      task,
    });
  } catch (error) {
    console.error(
      "Change priority error:",
      error
    );

    return res
      .status(error.statusCode || 500)
      .json({
        success: false,
        message:
          error.message ||
          "Unable to change task priority",
      });
  }
};

/*
|--------------------------------------------------------------------------
| Change task assignee
|--------------------------------------------------------------------------
*/

const changeTaskAssignee = async (
  req,
  res
) => {
  try {
    if (
      !["admin", "manager"].includes(
        req.user.role
      )
    ) {
      return res.status(403).json({
        success: false,
        message:
          "Only admin or manager can change task assignee",
      });
    }

    const task =
      await updateTaskAssigneeById(
        req.params.id,
        req.body.assignedTo,
        req.user
      );

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    return res.status(200).json({
      success: true,
      message:
        "Task assignee updated successfully",
      task,
    });
  } catch (error) {
    console.error(
      "Change assignee error:",
      error
    );

    return res
      .status(error.statusCode || 500)
      .json({
        success: false,
        message:
          error.message ||
          "Unable to change task assignee",
      });
  }
};

/*
|--------------------------------------------------------------------------
| Delete task
|--------------------------------------------------------------------------
*/

const deleteTask = async (
  req,
  res
) => {
  try {
    if (
      !["admin", "manager"].includes(
        req.user.role
      )
    ) {
      return res.status(403).json({
        success: false,
        message:
          "Only admin or manager can delete tasks",
      });
    }

    const task = await deleteTaskById(
      req.params.id,
      req.user.userId,
      req.user
    );

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    return res.status(200).json({
      success: true,
      message:
        "Task deleted successfully",
    });
  } catch (error) {
    console.error(
      "Delete task error:",
      error
    );

    return res
      .status(error.statusCode || 500)
      .json({
        success: false,
        message:
          error.message ||
          "Unable to delete task",
      });
  }
};

module.exports = {
  addTask,
  getTasks,
  getTask,
  updateTask,
  changeTaskStatus,
  changeTaskPriority,
  changeTaskAssignee,
  deleteTask,
};