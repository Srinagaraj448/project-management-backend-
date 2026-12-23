const Joi = require("joi");

const objectIdPattern = /^[0-9a-fA-F]{24}$/;

// Optional links to other records in the same project
const optionalLink = Joi.string()
  .pattern(objectIdPattern)
  .allow(null, "")
  .messages({
    "string.pattern.base":
      "Invalid link ID",
  });

const taskLinks = {
  module: optionalLink,
  story: optionalLink,
  defect: optionalLink,
};

const taskStatuses = [
  "Pending",
  "In Progress",
  "Completed",
];

const taskPriorities = [
  "Low",
  "Medium",
  "High",
];

/*
|--------------------------------------------------------------------------
| Create task validation
|--------------------------------------------------------------------------
*/

const createTaskSchema = Joi.object({
  ...taskLinks,

  title: Joi.string()
    .trim()
    .min(3)
    .max(150)
    .required()
    .messages({
      "string.empty":
        "Task title is required",

      "string.min":
        "Task title must contain at least 3 characters",

      "string.max":
        "Task title cannot exceed 150 characters",

      "any.required":
        "Task title is required",
    }),

  description: Joi.string()
    .trim()
    .allow("")
    .max(1000)
    .default("")
    .messages({
      "string.max":
        "Description cannot exceed 1000 characters",
    }),

  project: Joi.string()
    .pattern(objectIdPattern)
    .required()
    .messages({
      "string.empty":
        "Project is required",

      "string.pattern.base":
        "Invalid project ID",

      "any.required":
        "Project is required",
    }),

  assignedTo: Joi.alternatives()
    .try(
      Joi.string()
        .pattern(objectIdPattern)
        .messages({
          "string.pattern.base":
            "Invalid employee ID",
        }),

      Joi.valid(null, "")
    )
    .optional(),

  assignedDate: Joi.alternatives()
    .try(
      Joi.date().iso(),
      Joi.valid(null, "")
    )
    .optional()
    .messages({
      "date.format":
        "Assigned date must be a valid ISO date",
    }),

  startDate: Joi.alternatives()
    .try(
      Joi.date().iso(),
      Joi.valid(null, "")
    )
    .optional()
    .messages({
      "date.format":
        "Start date must be a valid ISO date",
    }),

  dueDate: Joi.alternatives()
    .try(
      Joi.date().iso(),
      Joi.valid(null, "")
    )
    .optional()
    .messages({
      "date.format":
        "Due date must be a valid ISO date",
    }),

  priority: Joi.string()
    .valid(...taskPriorities)
    .default("Medium")
    .messages({
      "any.only":
        "Priority must be Low, Medium, or High",
    }),

  status: Joi.string()
    .valid(...taskStatuses)
    .default("Pending")
    .messages({
      "any.only":
        "Status must be Pending, In Progress, or Completed",
    }),
});

/*
|--------------------------------------------------------------------------
| Update complete task validation
|--------------------------------------------------------------------------
*/

const updateTaskSchema = Joi.object({
  ...taskLinks,

  title: Joi.string()
    .trim()
    .min(3)
    .max(150)
    .optional()
    .messages({
      "string.min":
        "Task title must contain at least 3 characters",

      "string.max":
        "Task title cannot exceed 150 characters",
    }),

  description: Joi.string()
    .trim()
    .allow("")
    .max(1000)
    .optional()
    .messages({
      "string.max":
        "Description cannot exceed 1000 characters",
    }),

  project: Joi.string()
    .pattern(objectIdPattern)
    .optional()
    .messages({
      "string.pattern.base":
        "Invalid project ID",
    }),

  assignedTo: Joi.alternatives()
    .try(
      Joi.string()
        .pattern(objectIdPattern)
        .messages({
          "string.pattern.base":
            "Invalid employee ID",
        }),

      Joi.valid(null, "")
    )
    .optional(),

  assignedDate: Joi.alternatives()
    .try(
      Joi.date().iso(),
      Joi.valid(null, "")
    )
    .optional(),

  startDate: Joi.alternatives()
    .try(
      Joi.date().iso(),
      Joi.valid(null, "")
    )
    .optional(),

  dueDate: Joi.alternatives()
    .try(
      Joi.date().iso(),
      Joi.valid(null, "")
    )
    .optional(),

  priority: Joi.string()
    .valid(...taskPriorities)
    .optional()
    .messages({
      "any.only":
        "Priority must be Low, Medium, or High",
    }),

  status: Joi.string()
    .valid(...taskStatuses)
    .optional()
    .messages({
      "any.only":
        "Status must be Pending, In Progress, or Completed",
    }),
})
  .min(1)
  .messages({
    "object.min":
      "At least one field is required",
  });

/*
|--------------------------------------------------------------------------
| Inline status change and drag-and-drop validation
|--------------------------------------------------------------------------
|
| The reason is optional in Joi because:
| - Forward movement does not need a reason.
| - Backward movement needs a reason.
|
| The service/controller will check whether it is a backward movement.
|--------------------------------------------------------------------------
*/

const changeStatusSchema = Joi.object({
  status: Joi.string()
    .valid(...taskStatuses)
    .required()
    .messages({
      "any.only":
        "Status must be Pending, In Progress, or Completed",

      "any.required":
        "Status is required",

      "string.empty":
        "Status is required",
    }),

  reason: Joi.string()
    .trim()
    .allow("")
    .max(1000)
    .default("")
    .messages({
      "string.max":
        "Backward movement reason cannot exceed 1000 characters",
    }),
});

/*
|--------------------------------------------------------------------------
| Inline assignee change validation
|--------------------------------------------------------------------------
*/

const changeAssigneeSchema = Joi.object({
  assignedTo: Joi.alternatives()
    .try(
      Joi.string()
        .pattern(objectIdPattern)
        .messages({
          "string.pattern.base":
            "Invalid employee ID",
        }),

      Joi.valid(null, "")
    )
    .required()
    .messages({
      "any.required":
        "Assigned employee field is required",
    }),
});

/*
|--------------------------------------------------------------------------
| Inline priority change validation
|--------------------------------------------------------------------------
*/

const changePrioritySchema = Joi.object({
  priority: Joi.string()
    .valid(...taskPriorities)
    .required()
    .messages({
      "any.only":
        "Priority must be Low, Medium, or High",

      "any.required":
        "Priority is required",

      "string.empty":
        "Priority is required",
    }),
});

module.exports = {
  createTaskSchema,
  updateTaskSchema,
  changeStatusSchema,
  changeAssigneeSchema,
  changePrioritySchema,
};