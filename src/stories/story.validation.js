const Joi = require("joi");
const { objectId, link, text } = require("../utils/workItem");
const { STORY_STATUSES } = require("./story.model");

const fields = {
  title: Joi.string().trim().min(3).max(200),
  description: text(),
  acceptanceCriteria: text(),
  priority: Joi.string().valid("Low", "Medium", "High"),
  storyPoints: Joi.number().min(0).max(100).allow(null),
  module: link,
};

const status = Joi.string().valid(...STORY_STATUSES);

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
