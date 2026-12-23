const Defect = require("./defect.model");
const access = require("../utils/access");
const httpError = require("../utils/httpError");
const { nextId } = require("../utils/nextId");
const { createService } = require("../utils/workItem");
const { createExtras, extraPopulate } = require("../utils/workExtras");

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
  populate: extraPopulate,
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

module.exports = {
  ...service,
  ...createExtras({ Model: Defect, service, name: "defect", ownerField: "reportedBy" }),
  makeDefectId,
  changeStatus,
};
