const { createRouter } = require("../utils/workItem");
const { extraRoutes } = require("../utils/workExtras");
const service = require("./defect.service");
const schemas = require("./defect.validation");

module.exports = createRouter({ service, name: "defect", extend: extraRoutes(service), ...schemas });
