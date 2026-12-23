const Joi = require("joi");
const { objectId, link, text } = require("../utils/workItem");
const { TEST_STATUSES } = require("./testcase.model");

const fields = {
  scenario: Joi.string().trim().min(3).max(300),
  steps: text(),
  expectedResult: text(),
  actualResult: text(),
  comments: text(),
  module: link,
  story: link,
};

const status = Joi.string().valid(...TEST_STATUSES);

module.exports = {
  createSchema: Joi.object({
    ...fields,
    scenario: fields.scenario.required(),
    project: objectId.required(),
    status,
    assignedTo: link,
  }),
  updateSchema: Joi.object(fields).min(1),
  statusSchema: Joi.object({
    status: status.required(),
    actualResult: text(),
    note: text(1000),
  }),
};
