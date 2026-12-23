const Joi = require("joi");
const { objectId, link, text } = require("../utils/workItem");
const { date, extraSchema } = require("../utils/workExtras");
const { STORY_STATUSES, STORY_TYPES, DEPLOYMENT_STATUSES } = require("./story.model");

const fields = {
  ...extraSchema,
  title: Joi.string().trim().min(3).max(200),
  description: text(),
  acceptanceCriteria: text(),
  priority: Joi.string().valid("Low", "Medium", "High"),
  storyPoints: Joi.number().min(0).max(100).allow(null),
  module: link,
  epic: link,
  feature: link,
  associatedStory: link,
  impactedStory: link,
  version: text(20),
  type: Joi.string().valid(...STORY_TYPES),
  deploymentStatus: Joi.string().valid("", ...DEPLOYMENT_STATUSES),
  plannedDeploymentDate: date,
  actualDeploymentDate: date,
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
