const { createRouter } = require("../utils/workItem");
const { extraRoutes } = require("../utils/workExtras");
const service = require("./story.service");
const schemas = require("./story.validation");

module.exports = createRouter({ service, name: "user story", extend: extraRoutes(service), ...schemas });
