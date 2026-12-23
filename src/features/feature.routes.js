const { createRouter } = require("../utils/workItem");
const { extraRoutes } = require("../utils/workExtras");
const service = require("./feature.service");
const schemas = require("./feature.validation");

module.exports = createRouter({ service, name: "feature", extend: extraRoutes(service), ...schemas });
