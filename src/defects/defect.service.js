const fs = require("fs/promises");

const Defect = require("./defect.model");
const access = require("../utils/access");
const httpError = require("../utils/httpError");
const { nextId } = require("../utils/nextId");
const { createService } = require("../utils/workItem");
const { MAX_FILES, filePath, inspectFile } = require("./defect.files");

const makeDefectId = () =>
  nextId({ key: "defect", prefix: "BUG-", Model: Defect, field: "defectId" });

const service = createService({
  Model: Defect,
  page: "defects",
  name: "defect",
  type: "defect",
  path: "/defects",
  titleField: "title",
  idField: "defectId",
  ownerField: "reportedBy",
  makeId: makeDefectId,
  populate: [
    { path: "story", select: "storyId title status" },
    { path: "testCase", select: "testCaseId scenario status" },
    { path: "comments.by", select: "name" },
    { path: "attachments.uploadedBy", select: "name" },
  ],
  searchFields: ["defectId", "title", "description"],
  filterFields: ["status", "severity", "priority"],
  // New <-> Assigned follows the assignee
  onAssign: (defect, user) => {
    const from = defect.status;
    if (defect.assignedTo && from === "New") defect.status = "Assigned";
    if (!defect.assignedTo && from === "Assigned") defect.status = "New";
    if (user && from !== defect.status) {
      defect.history.push({
        action: "Status",
        from,
        to: defect.status,
        by: access.userIdOf(user),
      });
    }
  },
});

// What a normal user may choose. Admins and managers may choose any status.
const ASSIGNEE_STATUSES = [
  "Resolved",
  "Fixed",
  "Duplicate",
  "Rejected",
  "Deferred",
  "Not a Defect",
];
const REPORTER_STATUSES = ["Closed", "Reopened"];
const CANNOT_REOPEN = ["New", "Assigned"];

const changeStatus = async (id, { status, note = "" }, user) => {
  const defect = await service.load(id, user);
  const me = access.userIdOf(user);
  const from = defect.status;

  if (from === status) return service.full(defect._id);

  const allowed =
    access.isLead(user) ||
    (access.sameId(defect.assignedTo, me) && ASSIGNEE_STATUSES.includes(status)) ||
    (access.sameId(defect.reportedBy, me) && REPORTER_STATUSES.includes(status));

  if (!allowed) throw httpError(403, `You cannot move this defect to ${status}`);

  if (from === "Closed" && status !== "Reopened" && !access.isLead(user)) {
    throw httpError(400, "Reopen this defect before changing its status");
  }
  if (status === "Reopened" && CANNOT_REOPEN.includes(from)) {
    throw httpError(400, "This defect is already open");
  }
  if (status === "Reopened" && !note.trim()) {
    throw httpError(400, "Give a reason for reopening this defect");
  }
  if (status === "Assigned" && !defect.assignedTo) {
    throw httpError(400, "Choose a person to assign this defect to");
  }

  defect.status = status;
  defect.history.push({ action: "Status", from, to: status, note, by: me });
  await defect.save();

  // The reporter hears about every outcome, the assignee about a reopen
  const tell = ASSIGNEE_STATUSES.includes(status)
    ? defect.reportedBy
    : status === "Reopened" ? defect.assignedTo : null;

  if (tell && !access.sameId(tell, me)) {
    await access.notify({
      user: tell,
      message: `${defect.defectId} was marked ${status}: ${defect.title}`,
      type: "defect",
      link: `/defects/${defect._id}`,
    });
  }

  return service.full(defect._id);
};

const addComment = async (id, text, user) => {
  const defect = await service.load(id, user);

  defect.comments.push({ text, by: access.userIdOf(user) });
  await defect.save();

  return service.full(defect._id);
};

/*
|--------------------------------------------------------------------------
| Attachments
|--------------------------------------------------------------------------
*/

const checkCanAttach = async (id, user) => {
  const defect = await service.load(id, user);
  const me = access.userIdOf(user);

  if (
    !access.isLead(user) &&
    !access.sameId(defect.reportedBy, me) &&
    !access.sameId(defect.assignedTo, me)
  ) {
    throw httpError(403, "Only the reporter, the assignee, an admin or a manager can add files");
  }

  if (defect.attachments.length >= MAX_FILES) {
    throw httpError(400, `A defect can have up to ${MAX_FILES} files`);
  }
};

const addAttachment = async (id, file, user) => {
  try {
    const details = await inspectFile(file);

    // The filter re-checks the limit, so parallel uploads cannot pass it
    const updated = await Defect.findOneAndUpdate(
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

    if (!updated) throw httpError(400, `A defect can have up to ${MAX_FILES} files`);
  } catch (error) {
    await fs.rm(file.path, { force: true });
    throw error;
  }

  return service.full(id);
};

const findAttachment = async (id, attachmentId, user) => {
  const defect = await service.load(id, user);
  const attachment = defect.attachments.id(attachmentId);

  if (!attachment) throw httpError(404, "File not found");

  return { defect, attachment };
};

const removeAttachment = async (id, attachmentId, user) => {
  const { defect, attachment } = await findAttachment(id, attachmentId, user);

  if (
    !access.isLead(user) &&
    !access.sameId(attachment.uploadedBy, access.userIdOf(user))
  ) {
    throw httpError(403, "Only the person who added this file, an admin or a manager can remove it");
  }

  await Defect.updateOne(
    { _id: defect._id },
    { $pull: { attachments: { _id: attachment._id } } }
  );
  await fs.rm(filePath(attachment.fileName), { force: true });

  return service.full(defect._id);
};

module.exports = {
  ...service,
  makeDefectId,
  changeStatus,
  addComment,
  checkCanAttach,
  addAttachment,
  findAttachment,
  removeAttachment,
};
