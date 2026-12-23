const express = require("express");
const Joi = require("joi");

const Link = require("./link.model");
const Epic = require("../epics/epic.model");
const Feature = require("../features/feature.model");
const Story = require("../stories/story.model");
const Task = require("../tasks/task.model");
const TestCase = require("../testcases/testcase.model");
const Defect = require("../defects/defect.model");
const { protect } = require("../auth/auth.middleware");
const validate = require("../middleware/validate.middleware");
const access = require("../utils/access");
const httpError = require("../utils/httpError");
const { handle, objectId } = require("../utils/workItem");

/*
| Everything connected to one record:
| - links:    free links between any two records, shown on both
| - children: records that name this one as their epic, feature, story...
*/
const KINDS = {
  epics: { Model: Epic, page: "stories", id: "epicId", title: "title", field: "epic" },
  features: { Model: Feature, page: "stories", id: "featureId", title: "title", field: "feature" },
  stories: { Model: Story, page: "stories", id: "storyId", title: "title", field: "story" },
  tasks: { Model: Task, page: "tasks", id: "taskId", title: "title" },
  testCases: { Model: TestCase, page: "testCases", id: "testCaseId", title: "scenario", field: "testCase" },
  defects: { Model: Defect, page: "defects", id: "defectId", title: "title", field: "defect", owner: "reportedBy" },
};

const findVisible = async (kind, filter, user) => {
  const { Model, page, id, title, owner = "createdBy" } = KINDS[kind];
  const visible = await access.visibleFilter(user, page, owner);

  const rows = await Model.find({ $and: [visible, filter] })
    .select(`${id} ${title} status project assignedTo`)
    .populate("assignedTo", "name")
    .sort({ createdAt: 1 })
    .limit(200)
    .lean();

  return rows.map((row) => ({
    _id: row._id,
    kind,
    code: row[id],
    title: row[title],
    status: row.status,
    project: row.project,
    assignedTo: row.assignedTo,
  }));
};

const findOne = async (kind, id, user) => {
  if (!Object.hasOwn(KINDS, kind)) throw httpError(400, "Unknown record type");
  access.checkObjectId(id);
  const [record] = await findVisible(kind, { _id: id }, user);
  if (!record) throw httpError(404, "The record was not found");
  return record;
};

const findRelated = async (kind, id, user) => {
  await findOne(kind, id, user);
  const { field } = KINDS[kind];

  const rows = await Link.find({ $or: [{ from: id }, { to: id }] }).sort({ createdAt: 1 }).lean();
  const links = await Promise.all(
    rows.map(async (row) => {
      const outward = access.sameId(row.from, id);
      const [record] = await findVisible(
        outward ? row.toKind : row.fromKind,
        { _id: outward ? row.to : row.from },
        user
      );
      return (
        record && {
          _id: row._id,
          relation: outward ? row.relation : Link.RELATIONS[row.relation],
          canRemove: access.isLead(user) || access.sameId(row.createdBy, access.userIdOf(user)),
          record,
        }
      );
    })
  );

  const children = {};
  await Promise.all(
    Object.entries(KINDS).map(async ([child, { Model }]) => {
      if (field && Model.schema.path(field)) {
        children[child] = await findVisible(child, { [field]: id }, user);
      }
    })
  );

  // Records deleted or hidden from this person are left out
  return { links: links.filter(Boolean), children };
};

const kind = Joi.string().valid(...Object.keys(KINDS)).required();
const linkSchema = Joi.object({
  fromKind: kind,
  from: objectId.required(),
  toKind: kind,
  to: objectId.required(),
  relation: Joi.string().valid(...Object.keys(Link.RELATIONS)).default("Relates to"),
});

const router = express.Router();
router.use(protect);

router.get("/:kind/:id", handle((req) => findRelated(req.params.kind, req.params.id, req.user)));

router.post(
  "/",
  validate(linkSchema),
  handle(async ({ body, user }) => {
    const from = await findOne(body.fromKind, body.from, user);
    const to = await findOne(body.toKind, body.to, user);

    if (access.sameId(from, to)) throw httpError(400, "A record cannot be linked to itself");
    if (!access.sameId(from.project, to.project)) {
      throw httpError(400, "Both records must be in the same project");
    }
    if (await Link.exists({ $or: [{ from, to }, { from: to, to: from }] })) {
      throw httpError(409, "These records are already linked");
    }

    await Link.create({ ...body, createdBy: access.userIdOf(user) });
    return findRelated(body.fromKind, body.from, user);
  }, 201)
);

router.delete(
  "/:id",
  handle(async (req) => {
    access.checkObjectId(req.params.id);
    const link = await Link.findById(req.params.id);
    if (!link) throw httpError(404, "The link was not found");

    await findOne(link.fromKind, link.from, req.user);
    if (!access.isLead(req.user) && !access.sameId(link.createdBy, access.userIdOf(req.user))) {
      throw httpError(403, "Only the person who added this link, an admin or a manager can remove it");
    }

    await link.deleteOne();
    return { message: "Link removed" };
  })
);

module.exports = router;
