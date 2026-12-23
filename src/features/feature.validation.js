const Joi = require("joi");
const { objectId, link, text } = require("../utils/workItem");
const { extraSchema } = require("../utils/workExtras");
const { STATUSES } = require("./feature.model");

const fields = {
  ...extraSchema,
  title: Joi.string().trim().min(3).max(200),
  description: text(),
  priority: Joi.string().valid("Low", "Medium", "High"),
  module: link,
  epic: link,
};

const status = Joi.string().valid(...STATUSES);

module.exports = {
  createSchema: Joi.object({
    ...fields,
    title: fields.title.required(),
    project: objectId.required(),
    status,
    assignedTo: link,
  }),
  updateSchema: Joi.object(fields).min(1),
  statusSchema: Joi.object({ status: status.required(), note: text(1000) }),
};
