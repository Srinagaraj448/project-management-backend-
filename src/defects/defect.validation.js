const Joi = require("joi");
const { objectId, link, text } = require("../utils/workItem");
const { extraSchema } = require("../utils/workExtras");
const { DEFECT_STATUSES, SEVERITIES, CATEGORIES, EXECUTION_TYPES } = require("./defect.model");

const fields = {
  ...extraSchema,
  title: Joi.string().trim().min(3).max(300),
  description: text(),
  stepsToReproduce: text(),
  expectedResult: text(),
  actualResult: text(),
  severity: Joi.string().valid(...SEVERITIES),
  priority: Joi.string().valid("Low", "Medium", "High"),
  module: link,
  story: link,
  testCase: link,
  feature: link,
  category: Joi.string().valid(...CATEGORIES),
  environment: text(100),
  executionType: Joi.string().valid("", ...EXECUTION_TYPES),
};

module.exports = {
  createSchema: Joi.object({
    ...fields,
    title: fields.title.required(),
    project: objectId.required(),
    assignedTo: link,
  }),
  updateSchema: Joi.object(fields).min(1),
  statusSchema: Joi.object({
    status: Joi.string().valid(...DEFECT_STATUSES).required(),
    note: text(1000),
  }),
};
