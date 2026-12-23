const { createRouter } = require("../utils/workItem");
const service = require("./story.service");
const schemas = require("./story.validation");

module.exports = createRouter({ service, name: "user story", ...schemas });
