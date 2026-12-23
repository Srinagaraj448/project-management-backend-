const mongoose = require("mongoose");

const Feature = require("./feature.model");
const { nextId } = require("../utils/nextId");
const { createService } = require("../utils/workItem");
const { createExtras, createStatusChange, extraPopulate } = require("../utils/workExtras");

const service = createService({
  Model: Feature,
  page: "stories",
  name: "feature",
  type: "story",
  path: "/features",
  titleField: "title",
  idField: "featureId",
  ownerField: "createdBy",
  makeId: () => nextId({ key: "feature", prefix: "FE-", Model: Feature, field: "featureId" }),
  populate: extraPopulate,
  searchFields: ["featureId", "title", "description"],
  filterFields: ["status", "priority"],
  // Stories always belong to the epic of their feature
  onUpdate: ({ _id, epic }) =>
    mongoose.model("Story").updateMany({ feature: _id }, { $set: { epic } }),
  onRemove: ({ _id }) =>
    Promise.all(
      ["Story", "Defect"].map((name) =>
        mongoose.model(name).updateMany({ feature: _id }, { $set: { feature: null } })
      )
    ),
});

module.exports = {
  ...service,
  ...createExtras({ Model: Feature, service, name: "feature", ownerField: "createdBy" }),
  changeStatus: createStatusChange(service, "feature"),
};
