const mongoose = require("mongoose");

const Epic = require("./epic.model");
const { nextId } = require("../utils/nextId");
const { createService } = require("../utils/workItem");
const { createExtras, createStatusChange, extraPopulate } = require("../utils/workExtras");

const service = createService({
  Model: Epic,
  page: "stories",
  name: "epic",
  type: "story",
  path: "/epics",
  titleField: "title",
  idField: "epicId",
  ownerField: "createdBy",
  makeId: () => nextId({ key: "epic", prefix: "EP-", Model: Epic, field: "epicId" }),
  populate: extraPopulate,
  searchFields: ["epicId", "title", "description"],
  filterFields: ["status", "priority"],
  // Features and stories are kept, they just no longer belong to this epic
  onRemove: ({ _id }) =>
    Promise.all(
      ["Feature", "Story"].map((name) =>
        mongoose.model(name).updateMany({ epic: _id }, { $set: { epic: null } })
      )
    ),
});

module.exports = {
  ...service,
  ...createExtras({ Model: Epic, service, name: "epic", ownerField: "createdBy" }),
  changeStatus: createStatusChange(service, "epic"),
};
