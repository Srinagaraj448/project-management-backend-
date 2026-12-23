const multer = require("multer");

const { createRouter, objectId } = require("../utils/workItem");
const httpError = require("../utils/httpError");
const service = require("./testcase.service");
const schemas = require("./testcase.validation");
const { importTestCases } = require("./testcase.import");

const excel = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, callback) =>
    /\.xlsx$/i.test(file.originalname)
      ? callback(null, true)
      : callback(httpError(400, "Choose an .xlsx Excel file")),
}).single("file");

const readExcel = (req, res, next) =>
  excel(req, res, (error) => {
    if (error?.code === "LIMIT_FILE_SIZE") {
      return next(httpError(400, "The Excel file is larger than 10 MB"));
    }
    if (error) return next(httpError(error.statusCode || 400, error.message));
    if (!req.file) return next(httpError(400, "Choose an Excel file"));
    return next();
  });

module.exports = createRouter({
  service,
  name: "test case",
  ...schemas,
  extend: (router, { handle, lead }) => {
    router.post(
      "/import",
      lead,
      readExcel,
      handle(async (req) => {
        const { error, value: project } = objectId.required().validate(req.body?.project);
        if (error) throw httpError(400, "Choose a project");

        return {
          result: await importTestCases(
            { buffer: req.file.buffer, project, confirm: req.body.confirm === "true" },
            req.user
          ),
        };
      })
    );
  },
});
