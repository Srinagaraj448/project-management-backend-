const Story = require("./story.model");
const access = require("../utils/access");
const httpError = require("../utils/httpError");
const { nextId } = require("../utils/nextId");
const { createService } = require("../utils/workItem");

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
  populate: [],
  searchFields: ["storyId", "title", "description"],
  filterFields: ["status", "priority"],
});

// Admin, manager, creator or assignee
const changeStatus = async (id, { status, note }, user) => {
  const story = await service.load(id, user);
  const me = access.userIdOf(user);

  if (
    !access.isLead(user) &&
    !access.sameId(story.assignedTo, me) &&
    !access.sameId(story.createdBy, me)
  ) {
    throw httpError(403, "Only the assignee, the creator, an admin or a manager can change this status");
  }

  if (story.status !== status) {
    story.history.push({ action: "Status", from: story.status, to: status, note, by: me });
    story.status = status;
    await story.save();
  }

  return service.full(story._id);
};

module.exports = { ...service, changeStatus };
