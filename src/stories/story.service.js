const Story = require("./story.model");
const { nextId } = require("../utils/nextId");
const { createService } = require("../utils/workItem");
const { createExtras, createStatusChange, extraPopulate } = require("../utils/workExtras");

const service = createService({
  Model: Story,
  page: "stories",
  name: "user story",
  type: "story",
  path: "/stories",
  titleField: "title",
  idField: "storyId",
  ownerField: "createdBy",
  makeId: () => nextId({ key: "story", prefix: "US-", Model: Story, field: "storyId" }),
  populate: extraPopulate,
  searchFields: ["storyId", "title", "description"],
  filterFields: ["status", "priority"],
});

module.exports = {
  ...service,
  ...createExtras({ Model: Story, service, name: "user story", ownerField: "createdBy" }),
  changeStatus: createStatusChange(service, "user story"),
};
