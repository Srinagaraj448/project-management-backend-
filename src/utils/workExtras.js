const fs = require("fs/promises");
const Joi = require("joi");
const mongoose = require("mongoose");
const path = require("path");

const access = require("./access");
const httpError = require("./httpError");
const validate = require("../middleware/validate.middleware");
const { ref, text, link } = require("./workItem");
const { MAX_FILES, directory, filePath, inspectFile, receiveFile } = require("./workFiles");

/*
|--------------------------------------------------------------------------
| Planning fields, files, comments and time of epics, features,
| user stories and defects
|--------------------------------------------------------------------------
*/

const person = { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true };
const word = { type: String, trim: true, default: "" };
const hours = { type: Number, min: 0, default: 0 };

const extraFields = {
  release: ref("Release"),
  sprint: ref("Sprint"),
  labels: { type: [String], default: [] },
  team: word,
  client: word,
  startDate: { type: Date, default: null },
  endDate: { type: Date, default: null },
  // In hours. Actual effort only grows when someone logs time.
  estimatedEffort: hours,
  actualEffort: hours,
  attachments: [
    {
      originalName: String,
      fileName: String,
      mimeType: String,
      kind: { type: String, enum: ["image", "video"] },
      size: Number,
      uploadedBy: person,
      uploadedAt: { type: Date, default: Date.now },
    },
  ],
  comments: [
    {
      text: { type: String, required: true, trim: true },
      by: person,
      at: { type: Date, default: Date.now },
    },
  ],
};

const date = Joi.date().allow(null);

const extraSchema = {
  release: link,
  sprint: link,
  labels: Joi.array().items(Joi.string().trim().min(1).max(30)).max(10).unique(),
  team: text(100),
  client: text(100),
  startDate: date,
  endDate: date,
  estimatedEffort: Joi.number().min(0).max(10000),
};

const extraPopulate = [
  { path: "comments.by", select: "name" },
  { path: "attachments.uploadedBy", select: "name" },
];

const createExtras = ({ Model, service, name, ownerField }) => {
  const isInvolved = (item, user) => {
    const me = access.userIdOf(user);
    return (
      access.isLead(user) ||
      access.sameId(item[ownerField], me) ||
      access.sameId(item.assignedTo, me)
    );
  };

  const loadInvolved = async (id, user, action) => {
    const item = await service.load(id, user);
    if (!isInvolved(item, user)) {
      throw httpError(403, `Only the creator, the assignee, an admin or a manager can ${action}`);
    }
    return item;
  };

  const addComment = async (id, message, user) => {
    const item = await service.load(id, user);

    item.comments.push({ text: message, by: access.userIdOf(user) });
    await item.save();

    return service.full(item._id);
  };

  const logTime = async (id, { hours: spent, note }, user) => {
    const item = await loadInvolved(id, user, "log time");

    // $inc, so two people logging at once both count
    await Model.updateOne(
      { _id: item._id },
      {
        $inc: { actualEffort: spent },
        $push: {
          history: { action: "Time logged", to: `${spent} h`, note, by: access.userIdOf(user) },
        },
      }
    );

    return service.full(item._id);
  };

  const checkCanAttach = async (id, user) => {
    const item = await loadInvolved(id, user, "add files");

    if (item.attachments.length >= MAX_FILES) {
      throw httpError(400, `A ${name} can have up to ${MAX_FILES} files`);
    }
  };

  const addAttachment = async (id, file, user) => {
    try {
      const details = await inspectFile(file);

      // The filter re-checks the limit, so parallel uploads cannot pass it
      const updated = await Model.findOneAndUpdate(
        { _id: id, [`attachments.${MAX_FILES - 1}`]: { $exists: false } },
        {
          $push: {
            attachments: {
              originalName: file.originalname,
              fileName: file.filename,
              size: file.size,
              uploadedBy: access.userIdOf(user),
              ...details,
            },
          },
        }
      );

      if (!updated) throw httpError(400, `A ${name} can have up to ${MAX_FILES} files`);
    } catch (error) {
      await fs.rm(file.path, { force: true });
      throw error;
    }

    return service.full(id);
  };

  const findAttachment = async (id, attachmentId, user) => {
    const item = await service.load(id, user);
    const attachment = item.attachments.id(attachmentId);

    if (!attachment) throw httpError(404, "File not found");

    return { item, attachment };
  };

  const removeAttachment = async (id, attachmentId, user) => {
    const { item, attachment } = await findAttachment(id, attachmentId, user);

    if (
      !access.isLead(user) &&
      !access.sameId(attachment.uploadedBy, access.userIdOf(user))
    ) {
      throw httpError(403, "Only the person who added this file, an admin or a manager can remove it");
    }

    await Model.updateOne(
      { _id: item._id },
      { $pull: { attachments: { _id: attachment._id } } }
    );
    await fs.rm(filePath(attachment.fileName), { force: true });

    return service.full(item._id);
  };

  return { addComment, logTime, checkCanAttach, addAttachment, findAttachment, removeAttachment };
};

// Epics, features and user stories: admin, manager, creator or assignee
const createStatusChange = (service, name) => async (id, { status, note }, user) => {
  const item = await service.load(id, user);
  const me = access.userIdOf(user);

  if (
    !access.isLead(user) &&
    !access.sameId(item.assignedTo, me) &&
    !access.sameId(item.createdBy, me)
  ) {
    throw httpError(
      403,
      `Only the assignee, the creator, an admin or a manager can change the status of this ${name}`
    );
  }

  if (item.status !== status) {
    item.history.push({ action: "Status", from: item.status, to: status, note, by: me });
    item.status = status;
    await item.save();
  }

  return service.full(item._id);
};

const commentSchema = Joi.object({ text: Joi.string().trim().min(1).max(2000).required() });
const timeSchema = Joi.object({
  hours: Joi.number().min(0.25).max(200).required(),
  note: text(500),
});

const extraRoutes = (service) => (router, { handle }) => {
  // Check access before accepting a large file
  const canAttach = (req, res, next) =>
    service.checkCanAttach(req.params.id, req.user).then(() => next(), next);

  router.post(
    "/:id/comments",
    validate(commentSchema),
    handle(
      async (req) => ({ item: await service.addComment(req.params.id, req.body.text, req.user) }),
      201
    )
  );

  router.post(
    "/:id/time",
    validate(timeSchema),
    handle(
      async (req) => ({ item: await service.logTime(req.params.id, req.body, req.user) }),
      201
    )
  );

  router.post(
    "/:id/attachments",
    canAttach,
    receiveFile,
    handle(
      async (req) => ({ item: await service.addAttachment(req.params.id, req.file, req.user) }),
      201
    )
  );

  router.get("/:id/attachments/:attachmentId", async (req, res, next) => {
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
  });

  router.delete(
    "/:id/attachments/:attachmentId",
    handle(async (req) => ({
      item: await service.removeAttachment(req.params.id, req.params.attachmentId, req.user),
    }))
  );
};

module.exports = {
  extraFields,
  extraSchema,
  extraPopulate,
  createExtras,
  createStatusChange,
  extraRoutes,
  date,
  word,
};
