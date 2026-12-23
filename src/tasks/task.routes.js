const express = require("express");

const {
  addTask,
  getTasks,
  getTask,
  updateTask,
  changeTaskStatus,
  changeTaskPriority,
  changeTaskAssignee,
  deleteTask,
} = require("./task.controller");

const {
  createTaskSchema,
  updateTaskSchema,
  changeStatusSchema,
  changePrioritySchema,
  changeAssigneeSchema,
} = require("./task.validation");

const {
  protect,
  authorizeRoles,
} = require("../auth/auth.middleware");

const validate = require(
  "../middleware/validate.middleware"
);

const router = express.Router();

/*
|--------------------------------------------------------------------------
| All task routes require JWT authentication
|--------------------------------------------------------------------------
*/

router.use(protect);

/*
|--------------------------------------------------------------------------
| Get all tasks
|--------------------------------------------------------------------------
*/

router.get("/", getTasks);

/*
|--------------------------------------------------------------------------
| Create task
|--------------------------------------------------------------------------
*/

router.post(
  "/",
  authorizeRoles(
    "admin",
    "manager"
  ),
  validate(createTaskSchema),
  addTask
);

/*
|--------------------------------------------------------------------------
| Change task status
|--------------------------------------------------------------------------
|
| Admin, manager and user/employee can update status.
| Service checks whether the user can access that task.
|--------------------------------------------------------------------------
*/

router.patch(
  "/:id/status",
  authorizeRoles(
    "admin",
    "manager",
    "user",
    "employee"
  ),
  validate(changeStatusSchema),
  changeTaskStatus
);

/*
|--------------------------------------------------------------------------
| Change task priority
|--------------------------------------------------------------------------
|
| Only admin and manager can change priority.
|--------------------------------------------------------------------------
*/

router.patch(
  "/:id/priority",
  authorizeRoles(
    "admin",
    "manager"
  ),
  validate(changePrioritySchema),
  changeTaskPriority
);

/*
|--------------------------------------------------------------------------
| Change task assignee
|--------------------------------------------------------------------------
|
| Only admin and manager can change assignee.
|--------------------------------------------------------------------------
*/

router.patch(
  "/:id/assignee",
  authorizeRoles(
    "admin",
    "manager"
  ),
  validate(changeAssigneeSchema),
  changeTaskAssignee
);

/*
|--------------------------------------------------------------------------
| Get one task
|--------------------------------------------------------------------------
|
| Keep this route after the specific PATCH routes.
|--------------------------------------------------------------------------
*/

router.get("/:id", getTask);

/*
|--------------------------------------------------------------------------
| Update complete task
|--------------------------------------------------------------------------
|
| Only admin and manager can update complete task details.
| Status must be changed through PATCH /:id/status.
|--------------------------------------------------------------------------
*/

router.put(
  "/:id",
  authorizeRoles(
    "admin",
    "manager"
  ),
  validate(updateTaskSchema),
  updateTask
);

/*
|--------------------------------------------------------------------------
| Delete task
|--------------------------------------------------------------------------
*/

router.delete(
  "/:id",
  authorizeRoles(
    "admin",
    "manager"
  ),
  deleteTask
);

module.exports = router;