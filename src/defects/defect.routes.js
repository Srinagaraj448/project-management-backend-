const path = require("path");

const { createRouter } = require("../utils/workItem");
const validate = require("../middleware/validate.middleware");
const httpError = require("../utils/httpError");
const service = require("./defect.service");
const { directory, receiveFile } = require("./defect.files");
const { commentSchema, ...schemas } = require("./defect.validation");

// Check access before accepting a large file
const canAttach = (req, res, next) =>
  service.checkCanAttach(req.params.id, req.user).then(() => next(), next);

const sendAttachment = async (req, res, next) => {
  try {
    const { attachment } = await service.findAttachment(
      req.params.id,
      req.params.attachmentId,
      req.user
    );

    return res.sendFile(
      path.basename(attachment.fileName),
      {
        root: path.resolve(directory()),
        headers: {
          "Content-Type": attachment.mimeType,
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "private, max-age=3600",
        },
      },
      (error) => {
        if (error && !res.headersSent) {
          next(httpError(404, "The file is missing from the server"));
        }
      }
    );
  } catch (error) {
    return next(error);
  }
};

module.exports = createRouter({
  service,
  name: "defect",
  ...schemas,
  extend: (router, { handle }) => {
    router.post(
      "/:id/comments",
      validate(commentSchema),
      handle(
        async (req) => ({
          item: await service.addComment(req.params.id, req.body.text, req.user),
        }),
        201
      )
    );

    router.post(
      "/:id/attachments",
      canAttach,
      receiveFile,
      handle(
        async (req) => ({
          item: await service.addAttachment(req.params.id, req.file, req.user),
        }),
        201
      )
    );

    router.get("/:id/attachments/:attachmentId", sendAttachment);

    router.delete(
      "/:id/attachments/:attachmentId",
      handle(async (req) => ({
        item: await service.removeAttachment(
          req.params.id,
          req.params.attachmentId,
          req.user
        ),
      }))
    );
  },
});
