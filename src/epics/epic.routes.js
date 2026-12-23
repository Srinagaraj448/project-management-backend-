const { createRouter } = require("../utils/workItem");
const { extraRoutes } = require("../utils/workExtras");
const service = require("./epic.service");
const schemas = require("./epic.validation");

module.exports = createRouter({ service, name: "epic", extend: extraRoutes(service), ...schemas });
