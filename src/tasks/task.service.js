const mongoose = require("mongoose");

const Task = require("./task.model");

const User = require(
  "../auth/auth.model"
);

const Project = require(
  "../projects/project.model"
);
const access = require("../utils/access");
const {
  nextId,
} = require("../utils/nextId");

/*
|--------------------------------------------------------------------------
| Constants
|--------------------------------------------------------------------------
*/

const STATUS_ORDER = {
  Pending: 1,
  "In Progress": 2,
  Completed: 3,
};

const ALLOWED_STATUSES = [
  "Pending",
  "In Progress",
  "Completed",
];

const ALLOWED_PRIORITIES = [
  "Low",
  "Medium",
  "High",
];

/*
|--------------------------------------------------------------------------
| Helper: Escape search text
|--------------------------------------------------------------------------
*/

const escapeRegex = (value = "") => {
  return value.replace(
    /[.*+?^${}()|[\]\\]/g,
    "\\$&"
  );
};

/*
|--------------------------------------------------------------------------
| Helper: Validate MongoDB ObjectId
|--------------------------------------------------------------------------
*/

const checkObjectId = (
  id,
  message = "Invalid ID"
) => {
  if (
    !mongoose.Types.ObjectId.isValid(
      id
    )
  ) {
    const error = new Error(message);

    error.statusCode = 400;

    throw error;
  }
};

/*
|--------------------------------------------------------------------------
| Helper: Get logged-in user ID
|--------------------------------------------------------------------------
*/

const getLoggedInUserId = (
  loggedInUser
) => {
  return (
    loggedInUser?.userId ||
    loggedInUser?.id ||
    loggedInUser?._id
  );
};

/*
|--------------------------------------------------------------------------
| Helper: Populate task details
|--------------------------------------------------------------------------
*/

const populateTask = (query) => {
  return query
    .populate(
      "project",
      "name title status"
    )
    .populate("module", "name")
    .populate("story", "storyId title status")
    .populate("defect", "defectId title status")
    .populate(
      "assignedTo",
      "name email role isActive"
    )
    .populate(
      "createdBy",
      "name email role"
    )
    .populate(
      "deletedBy",
      "name email role"
    )
    .populate(
      "statusHistory.changedBy",
      "name email role"
    );
};

/*
|--------------------------------------------------------------------------
| Helper: Generate custom task ID
|--------------------------------------------------------------------------
*/

const generateTaskId = () =>
  nextId({
    key: "task",
    prefix: "TASK-",
    Model: Task,
    field: "taskId",
  });

const announceTask = (task, loggedInUser) =>
  access.afterAssign({
    projectId: task.project,
    assignee: task.assignedTo,
    actor: loggedInUser,
    type: "task",
    text: `${task.taskId} was assigned to you: ${task.title}`,
    link: `/tasks/${task._id}`,
  });

/*
|--------------------------------------------------------------------------
| Helper: Check project
|--------------------------------------------------------------------------
*/

const checkProject = async (
  projectId
) => {
  checkObjectId(
    projectId,
    "Invalid project ID"
  );

  const project =
    await Project.findById(
      projectId
    );

  if (!project) {
    const error = new Error(
      "Project not found"
    );

    error.statusCode = 404;

    throw error;
  }

  if (
    project.deleted === true ||
    project.isDeleted === true
  ) {
    const error = new Error(
      "Project is deleted"
    );

    error.statusCode = 400;

    throw error;
  }

  return project;
};

/*
|--------------------------------------------------------------------------
| Helper: Check employee
|--------------------------------------------------------------------------
*/

const checkUser = async (userId) => {
  checkObjectId(
    userId,
    "Invalid employee ID"
  );

  const user = await User.findById(
    userId
  );

  if (!user) {
    const error = new Error(
      "Assigned employee not found"
    );

    error.statusCode = 404;

    throw error;
  }

  if (user.isActive === false) {
    const error = new Error(
      "Cannot assign a task to an inactive employee"
    );

    error.statusCode = 400;

    throw error;
  }

  return user;
};

/*
|--------------------------------------------------------------------------
| Helper: Validate task dates
|--------------------------------------------------------------------------
*/

const validateDates = ({
  assignedDate,
  startDate,
  dueDate,
}) => {
  if (!dueDate) {
    return;
  }

  const assigned = assignedDate
    ? new Date(assignedDate)
    : null;

  const start = startDate
    ? new Date(startDate)
    : null;

  const due = new Date(dueDate);

  if (
    Number.isNaN(due.getTime())
  ) {
    const error = new Error(
      "Invalid due date"
    );

    error.statusCode = 400;

    throw error;
  }

  if (
    assigned &&
    Number.isNaN(
      assigned.getTime()
    )
  ) {
    const error = new Error(
      "Invalid assigned date"
    );

    error.statusCode = 400;

    throw error;
  }

  if (
    start &&
    Number.isNaN(start.getTime())
  ) {
    const error = new Error(
      "Invalid start date"
    );

    error.statusCode = 400;

    throw error;
  }

  if (
    assigned &&
    due < assigned
  ) {
    const error = new Error(
      "Due date cannot be before assigned date"
    );

    error.statusCode = 400;

    throw error;
  }

  if (
    start &&
    due < start
  ) {
    const error = new Error(
      "Due date cannot be before start date"
    );

    error.statusCode = 400;

    throw error;
  }
};

/*
|--------------------------------------------------------------------------
| Helper: Check whether the user can access a task
|--------------------------------------------------------------------------
*/

const canAccessTask = (
  task,
  loggedInUser
) => {
  if (!loggedInUser) {
    return false;
  }

  if (
    loggedInUser.role === "admin" ||
    loggedInUser.role === "manager"
  ) {
    return true;
  }

  const loggedInUserId =
    getLoggedInUserId(
      loggedInUser
    );

  if (!loggedInUserId) {
    return false;
  }

  const createdById =
    task.createdBy?._id ||
    task.createdBy;

  const assignedToId =
    task.assignedTo?._id ||
    task.assignedTo;

  return (
    createdById?.toString() ===
      loggedInUserId.toString() ||
    assignedToId?.toString() ===
      loggedInUserId.toString()
  );
};

/*
|--------------------------------------------------------------------------
| Create task
|--------------------------------------------------------------------------
*/

const createTask = async (
  taskData,
  loggedInUser
) => {
  const createdBy =
    getLoggedInUserId(loggedInUser);
  await checkProject(
    taskData.project
  );

  await access.checkLinks(
    taskData,
    taskData.project
  );

  if (taskData.assignedTo) {
    await checkUser(
      taskData.assignedTo
    );
  }

  const assignedDate =
    taskData.assignedDate ||
    new Date();

  const startDate =
    taskData.startDate ||
    assignedDate;

  validateDates({
    assignedDate,
    startDate,
    dueDate: taskData.dueDate,
  });

  const taskId =
    await generateTaskId();

  const initialStatus =
    taskData.status ||
    "Pending";

  const task = await Task.create({
    taskId,

    title: taskData.title,

    description:
      taskData.description || "",

    project:
      taskData.project,

    module: taskData.module || null,
    story: taskData.story || null,
    defect: taskData.defect || null,

    assignedTo:
      taskData.assignedTo ||
      null,

    assignedBy: createdBy,

    createdBy,

    assignedDate,

    startDate,

    dueDate:
      taskData.dueDate ||
      null,

    priority:
      taskData.priority ||
      "Medium",

    status:
      initialStatus,

    statusHistory: [
      {
        oldStatus:
          initialStatus,

        newStatus:
          initialStatus,

        reason:
          "Task created",

        changedBy:
          createdBy,

        changedAt:
          new Date(),
      },
    ],

    isDeleted: false,
  });

  if (task.assignedTo) {
    await announceTask(
      task,
      loggedInUser
    );
  }

  return populateTask(
    Task.findById(task._id)
  );
};

/*
|--------------------------------------------------------------------------
| Get all tasks
|--------------------------------------------------------------------------
*/

const findTasks = async (
  loggedInUser,
  queryData = {}
) => {
  const {
    search,
    status,
    priority,
    project,
    assignedTo,
    page = 1,
    limit = 100,
  } = queryData;

  // Own and assigned tasks, plus tasks in the person's projects
  const filter = await access.visibleFilter(
    loggedInUser,
    "tasks"
  );

  if (status) {
    if (
      !ALLOWED_STATUSES.includes(
        status
      )
    ) {
      const error = new Error(
        "Invalid task status"
      );

      error.statusCode = 400;

      throw error;
    }

    filter.status = status;
  }

  if (priority) {
    if (
      !ALLOWED_PRIORITIES.includes(
        priority
      )
    ) {
      const error = new Error(
        "Invalid task priority"
      );

      error.statusCode = 400;

      throw error;
    }

    filter.priority = priority;
  }

  if (project) {
    checkObjectId(
      project,
      "Invalid project filter"
    );

    filter.$and = [
      ...(filter.$and || []),
      { project },
    ];
  }

  /*
  |--------------------------------------------------------------------------
  | Only admin/manager can filter by another employee
  |--------------------------------------------------------------------------
  */

  if (
    assignedTo &&
    ["admin", "manager"].includes(
      loggedInUser?.role
    )
  ) {
    checkObjectId(
      assignedTo,
      "Invalid employee filter"
    );

    filter.assignedTo =
      assignedTo;
  }

  /*
  |--------------------------------------------------------------------------
  | Search
  |--------------------------------------------------------------------------
  */

  if (
    search &&
    search.trim()
  ) {
    const safeSearch =
      escapeRegex(
        search.trim()
      );

    const searchRegex =
      new RegExp(
        safeSearch,
        "i"
      );

    const [
      matchingUsers,
      matchingProjects,
    ] = await Promise.all([
      User.find({
        $or: [
          {
            name: searchRegex,
          },
          {
            email: searchRegex,
          },
        ],
      })
        .select("_id")
        .lean(),

      Project.find({
        $or: [
          {
            name: searchRegex,
          },
          {
            title: searchRegex,
          },
        ],
      })
        .select("_id")
        .lean(),
    ]);

    const userIds =
      matchingUsers.map(
        (user) => user._id
      );

    const projectIds =
      matchingProjects.map(
        (item) => item._id
      );

    const searchConditions = [
      {
        taskId: searchRegex,
      },
      {
        title: searchRegex,
      },
      {
        description:
          searchRegex,
      },
      {
        status: searchRegex,
      },
      {
        priority: searchRegex,
      },
      {
        assignedTo: {
          $in: userIds,
        },
      },
      {
        createdBy: {
          $in: userIds,
        },
      },
      {
        project: {
          $in: projectIds,
        },
      },
    ];

    if (filter.$and) {
      filter.$and.push({
        $or: searchConditions,
      });
    } else {
      filter.$or =
        searchConditions;
    }
  }

  /*
  |--------------------------------------------------------------------------
  | Pagination
  |--------------------------------------------------------------------------
  */

  const currentPage =
    Math.max(
      Number(page) || 1,
      1
    );

  const currentLimit =
    Math.min(
      Math.max(
        Number(limit) || 100,
        1
      ),
      200
    );

  const skip =
    (currentPage - 1) *
    currentLimit;

  const [tasks, total] =
    await Promise.all([
      populateTask(
        Task.find(filter)
          .sort({
            createdAt: -1,
          })
          .skip(skip)
          .limit(currentLimit)
      ),

      Task.countDocuments(
        filter
      ),
    ]);

  return {
    tasks,

    pagination: {
      total,

      page: currentPage,

      limit: currentLimit,

      totalPages:
        Math.ceil(
          total /
            currentLimit
        ),
    },
  };
};

/*
|--------------------------------------------------------------------------
| Get one task
|--------------------------------------------------------------------------
*/

const findTaskById = async (
  taskId,
  loggedInUser
) => {
  checkObjectId(
    taskId,
    "Invalid task ID"
  );

  const filter = await access.visibleFilter(
    loggedInUser,
    "tasks"
  );

  return populateTask(
    Task.findOne({
      ...filter,
      _id: taskId,
    })
  );
};

/*
|--------------------------------------------------------------------------
| Update complete task
|--------------------------------------------------------------------------
*/

const updateTaskById = async (
  taskId,
  updateData,
  loggedInUser
) => {
  checkObjectId(
    taskId,
    "Invalid task ID"
  );

  const existingTask =
    await Task.findOne({
      _id: taskId,
      isDeleted: { $ne: true },
    });

  if (!existingTask) {
    return null;
  }

  if (
    loggedInUser &&
    !canAccessTask(
      existingTask,
      loggedInUser
    )
  ) {
    const error = new Error(
      "You do not have permission to update this task"
    );

    error.statusCode = 403;

    throw error;
  }

  if (updateData.project) {
    await checkProject(
      updateData.project
    );
  }

  if (
    updateData.assignedTo
  ) {
    await checkUser(
      updateData.assignedTo
    );
  }

  // Links must stay inside the task's project
  const links = {};

  ["module", "story", "defect"].forEach((field) => {
    links[field] =
      updateData[field] === undefined
        ? existingTask[field]
        : updateData[field];
  });

  await access.checkLinks(
    links,
    updateData.project || existingTask.project
  );

  Object.assign(updateData, links);

  const assignedDate =
    updateData.assignedDate ??
    existingTask.assignedDate;

  const startDate =
    updateData.startDate ??
    existingTask.startDate;

  const dueDate =
    updateData.dueDate ??
    existingTask.dueDate;

  validateDates({
    assignedDate,
    startDate,
    dueDate,
  });

  if (
    updateData.assignedTo === ""
  ) {
    updateData.assignedTo =
      null;
  }

  if (
    updateData.startDate === ""
  ) {
    updateData.startDate =
      null;
  }

  if (
    updateData.dueDate === ""
  ) {
    updateData.dueDate =
      null;
  }

  /*
  |--------------------------------------------------------------------------
  | Prevent direct status updates from full update API
  |--------------------------------------------------------------------------
  |
  | Status must use PATCH /:id/status so history is saved.
  |--------------------------------------------------------------------------
  */

  delete updateData.status;

  delete updateData.statusHistory;

  delete updateData.isDeleted;

  delete updateData.deletedAt;

  delete updateData.deletedBy;

  delete updateData.createdBy;

  delete updateData.taskId;

  const updatedTask =
    await Task.findOneAndUpdate(
      {
        _id: taskId,
        isDeleted: { $ne: true },
      },
      {
        $set: updateData,
      },
      {
        new: true,
        runValidators: true,
      }
    );

  if (!updatedTask) {
    return null;
  }

  if (
    updatedTask.assignedTo &&
    !access.sameId(
      updatedTask.assignedTo,
      existingTask.assignedTo
    )
  ) {
    await announceTask(
      updatedTask,
      loggedInUser
    );
  }

  return populateTask(
    Task.findById(taskId)
  );
};

/*
|--------------------------------------------------------------------------
| Change task status
|--------------------------------------------------------------------------
*/

const updateTaskStatusById =
  async (
    taskId,
    status,
    reason,
    changedBy,
    loggedInUser
  ) => {
    checkObjectId(
      taskId,
      "Invalid task ID"
    );

    if (
      !ALLOWED_STATUSES.includes(
        status
      )
    ) {
      const error = new Error(
        "Invalid task status"
      );

      error.statusCode = 400;

      throw error;
    }

    const task =
      await Task.findOne({
        _id: taskId,
        isDeleted: { $ne: true },
      });

    if (!task) {
      return null;
    }

    if (
      loggedInUser &&
      !canAccessTask(
        task,
        loggedInUser
      )
    ) {
      const error = new Error(
        "You do not have permission to change this task status"
      );

      error.statusCode = 403;

      throw error;
    }

    const oldStatus =
      task.status;

    if (
      oldStatus === status
    ) {
      return populateTask(
        Task.findById(task._id)
      );
    }

    const oldStatusOrder =
      STATUS_ORDER[oldStatus];

    const newStatusOrder =
      STATUS_ORDER[status];

    const isBackwardMove =
      newStatusOrder <
      oldStatusOrder;

    if (
      isBackwardMove &&
      !reason?.trim()
    ) {
      const error = new Error(
        "Reason is required when moving a task backward"
      );

      error.statusCode = 400;

      throw error;
    }

    task.status = status;

    task.statusHistory.push({
      oldStatus,

      newStatus: status,

      reason: isBackwardMove
        ? reason.trim()
        : "",

      changedBy,

      changedAt:
        new Date(),
    });

    await task.save({ validateModifiedOnly: true });

    return populateTask(
      Task.findById(task._id)
    );
  };

/*
|--------------------------------------------------------------------------
| Change task priority
|--------------------------------------------------------------------------
*/

const updateTaskPriorityById =
  async (
    taskId,
    priority,
    loggedInUser
  ) => {
    checkObjectId(
      taskId,
      "Invalid task ID"
    );

    if (
      !ALLOWED_PRIORITIES.includes(
        priority
      )
    ) {
      const error = new Error(
        "Invalid task priority"
      );

      error.statusCode = 400;

      throw error;
    }

    const task =
      await Task.findOne({
        _id: taskId,
        isDeleted: { $ne: true },
      });

    if (!task) {
      return null;
    }

    if (
      loggedInUser &&
      !canAccessTask(
        task,
        loggedInUser
      )
    ) {
      const error = new Error(
        "You do not have permission to change this task priority"
      );

      error.statusCode = 403;

      throw error;
    }

    task.priority =
      priority;

    await task.save({ validateModifiedOnly: true });

    return populateTask(
      Task.findById(task._id)
    );
  };

/*
|--------------------------------------------------------------------------
| Change task assignee
|--------------------------------------------------------------------------
*/

const updateTaskAssigneeById =
  async (
    taskId,
    assignedTo,
    loggedInUser
  ) => {
    checkObjectId(
      taskId,
      "Invalid task ID"
    );

    const task =
      await Task.findOne({
        _id: taskId,
        isDeleted: { $ne: true },
      });

    if (!task) {
      return null;
    }

    if (
      loggedInUser &&
      !canAccessTask(
        task,
        loggedInUser
      )
    ) {
      const error = new Error(
        "You do not have permission to change the task assignee"
      );

      error.statusCode = 403;

      throw error;
    }

    if (
      assignedTo === null ||
      assignedTo === ""
    ) {
      task.assignedTo =
        null;

      task.assignedDate =
        null;
    } else {
      await checkUser(
        assignedTo
      );

      task.assignedTo =
        assignedTo;

      task.assignedDate =
        new Date();
    }

    const assigneeChanged =
      task.isModified("assignedTo");

    await task.save({ validateModifiedOnly: true });

    if (assigneeChanged && task.assignedTo) {
      await announceTask(task, loggedInUser);
    }

    return populateTask(
      Task.findById(task._id)
    );
  };

/*
|--------------------------------------------------------------------------
| Soft delete task
|--------------------------------------------------------------------------
*/

const deleteTaskById = async (
  taskId,
  deletedBy,
  loggedInUser
) => {
  checkObjectId(
    taskId,
    "Invalid task ID"
  );

  const task =
    await Task.findOne({
      _id: taskId,
      isDeleted: { $ne: true },
    });

  if (!task) {
    return null;
  }

  if (
    loggedInUser &&
    !canAccessTask(
      task,
      loggedInUser
    )
  ) {
    const error = new Error(
      "You do not have permission to delete this task"
    );

    error.statusCode = 403;

    throw error;
  }

  task.isDeleted = true;

  task.deletedAt =
    new Date();

  task.deletedBy =
    deletedBy || null;

  await task.save({ validateModifiedOnly: true });

  return task;
};

module.exports = {
  createTask,

  findTasks,

  findTaskById,

  updateTaskById,

  updateTaskStatusById,

  updateTaskPriorityById,

  updateTaskAssigneeById,

  deleteTaskById,
};