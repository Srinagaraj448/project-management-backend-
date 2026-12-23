const express = require("express");
const Joi = require("joi");
const mongoose = require("mongoose");

const { protect, authorizeRoles } = require("../auth/auth.middleware");
const validate = require("../middleware/validate.middleware");
const httpError = require("./httpError");
const access = require("./access");

/*
|--------------------------------------------------------------------------
| Shared behaviour of user stories, test cases and defects
|--------------------------------------------------------------------------
|
| Each folder keeps its own model, fields and rules, and uses these
| functions for the parts that must behave the same everywhere:
| visibility, assignment, history, links and deletion.
|--------------------------------------------------------------------------
*/

const historySchema = new mongoose.Schema({
  action: { type: String, required: true },
  from: { type: String, default: "" },
  to: { type: String, default: "" },
  note: { type: String, trim: true, default: "" },
  by: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  at: { type: Date, default: Date.now },
});

const ref = (name) => ({
  type: mongoose.Schema.Types.ObjectId,
  ref: name,
  default: null,
});

// Fields every work item has
const baseFields = {
  project: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Project",
    required: [true, "Project is required"],
  },
  module: ref("Module"),
  assignedTo: ref("User"),
  history: { type: [historySchema], default: [] },
  isDeleted: { type: Boolean, default: false },
  deletedAt: { type: Date, default: null },
  deletedBy: ref("User"),
};

const objectId = Joi.string()
  .pattern(/^[0-9a-fA-F]{24}$/)
  .messages({ "string.pattern.base": "Invalid ID" });

const link = objectId.allow(null, "");
const text = (max = 5000) => Joi.string().trim().allow("").max(max);

const assigneeSchema = Joi.object({ assignedTo: link.required() });

// Shown with every record that has the field
const LINKED = [
  { path: "epic", select: "epicId title status" },
  { path: "feature", select: "featureId title status" },
  { path: "story", select: "storyId title status" },
  { path: "testCase", select: "testCaseId scenario status" },
  { path: "associatedStory", select: "storyId title status" },
  { path: "impactedStory", select: "storyId title status" },
  { path: "release", select: "name status" },
  { path: "sprint", select: "name status" },
];

// Columns that can be searched as ?f_<column>=text
const COLUMNS = [
  "title", "scenario", "description", "acceptanceCriteria", "status", "priority",
  "severity", "category", "environment", "team", "client", "labels",
  "project", "module", "assignedTo", "epic", "feature", "story", "release", "sprint",
];

const checkDates = (item) => {
  if (item.startDate && item.endDate && item.endDate < item.startDate) {
    throw httpError(400, "The end date is before the start date");
  }
};

const createService = ({
  Model,
  page,
  name,
  type,
  path,
  titleField,
  idField,
  ownerField,
  makeId,
  populate,
  searchFields,
  filterFields,
  onAssign = () => {},
  onUpdate = () => {},
  onRemove = () => {},
  sort = { createdAt: -1 },
}) => {
  const withDetails = (query) =>
    [
      { path: "project", select: "name status" },
      { path: "module", select: "name" },
      { path: "assignedTo", select: "name email role isActive" },
      { path: ownerField, select: "name email role" },
      ...LINKED.filter((item) => Model.schema.path(item.path)),
      ...populate,
    ].reduce((current, item) => current.populate(item), query);

  const full = (id) =>
    withDetails(Model.findById(id)).populate("history.by", "name");

  const load = async (id, user) => {
    access.checkObjectId(id, `Invalid ${name} ID`);

    const filter = await access.visibleFilter(user, page, ownerField);
    const item = await Model.findOne({ ...filter, _id: id });

    if (!item) throw httpError(404, `The ${name} was not found`);

    return item;
  };

  const announce = (item, user) =>
    access.afterAssign({
      projectId: item.project,
      assignee: item.assignedTo,
      actor: user,
      type,
      text: `${item[idField]} was assigned to you: ${item[titleField]}`,
      link: `${path}/${item._id}`,
    });

  const create = async (data, user) => {
    await access.checkProjectAccess(data.project, user);
    await access.checkLinks(data, data.project);
    await access.connectParents(data, Model);

    if (!data.assignedTo) data.assignedTo = null;

    if (data.assignedTo) {
      if (!access.isLead(user)) {
        throw httpError(403, "Only an admin or manager can assign work");
      }

      await access.checkAssignee(data.assignedTo);
    }

    const item = new Model({
      ...data,
      [idField]: await makeId(data),
      [ownerField]: access.userIdOf(user),
      history: [{ action: "Created", by: access.userIdOf(user) }],
    });

    checkDates(item);
    if (item.assignedTo) onAssign(item);

    await item.save();

    if (item.assignedTo) await announce(item, user);

    return full(item._id);
  };

  const list = async (user, query = {}) => {
    const filter = await access.visibleFilter(user, page, ownerField);
    const and = filter.$and || [];

    for (const field of ["project", "module", "epic", "feature", "story", "testCase", "release", "sprint"]) {
      if (query[field] && Model.schema.path(field)) {
        access.checkObjectId(query[field], `Invalid ${field} filter`);
        and.push({ [field]: query[field] });
      }
    }

    // Work that is not planned yet
    if (query.backlog === "true" && Model.schema.path("sprint")) and.push({ sprint: null });

    for (const field of [idField, ...COLUMNS]) {
      const value = String(query[`f_${field}`] || "").trim();
      const column = Model.schema.path(field);
      if (!value || !column) continue;

      const search = new RegExp(access.escapeRegex(value), "i");
      const linked = column.options.ref && mongoose.model(column.options.ref);
      and.push({
        [field]: linked
          ? { $in: await linked.find({ [linked.schema.path("name") ? "name" : "title"]: search }).distinct("_id") }
          : search,
      });
    }

    for (const field of filterFields) {
      if (query[field]) and.push({ [field]: String(query[field]) });
    }

    if (query.mine === "true") {
      and.push({ assignedTo: access.userIdOf(user) });
    } else if (query.assignedTo === "none") {
      and.push({ assignedTo: null });
    } else if (query.assignedTo) {
      access.checkObjectId(query.assignedTo, "Invalid employee filter");
      and.push({ assignedTo: query.assignedTo });
    }

    if (typeof query.search === "string" && query.search.trim()) {
      const search = new RegExp(access.escapeRegex(query.search.trim()), "i");
      and.push({ $or: searchFields.map((field) => ({ [field]: search })) });
    }

    if (and.length) filter.$and = and;

    const page_ = Math.max(Number(query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(query.limit) || 25, 1), 500);

    const [items, total] = await Promise.all([
      withDetails(
        Model.find(filter)
          .select("-history -comments")
          .sort({ ...sort, _id: 1 })
          .skip((page_ - 1) * limit)
          .limit(limit)
      ),
      Model.countDocuments(filter),
    ]);

    return {
      items,
      pagination: {
        total,
        page: page_,
        limit,
        totalPages: Math.max(Math.ceil(total / limit), 1),
      },
    };
  };

  const get = async (id, user) => full((await load(id, user))._id);

  const update = async (id, data, user) => {
    const item = await load(id, user);

    if (
      !access.isLead(user) &&
      !access.sameId(item[ownerField], access.userIdOf(user))
    ) {
      throw httpError(
        403,
        `Only an admin, a manager or the person who created this ${name} can edit it`
      );
    }

    await access.checkLinks(data, item.project);
    await access.connectParents(data, Model, item);
    item.set(data);
    checkDates(item);

    if (item.isModified()) {
      item.history.push({ action: "Edited", by: access.userIdOf(user) });
      await item.save();
      await onUpdate(item);
    }

    return full(item._id);
  };

  const assign = async (id, assignedTo, user) => {
    const item = await load(id, user);
    const previous = item.assignedTo;
    const next = assignedTo || null;

    if (String(previous || "") === String(next || "")) return full(item._id);

    const person = next ? await access.checkAssignee(next) : null;

    item.assignedTo = next;
    item.history.push({
      action: next ? "Assigned" : "Unassigned",
      to: person?.name || "",
      by: access.userIdOf(user),
    });
    onAssign(item, user);
    await item.save();

    if (next) await announce(item, user);

    return full(item._id);
  };

  const remove = async (id, user) => {
    const item = await load(id, user);

    item.isDeleted = true;
    item.deletedAt = new Date();
    item.deletedBy = access.userIdOf(user);
    await item.save();
    await onRemove(item);
  };

  return { create, list, get, update, assign, remove, load, full };
};

// Run a handler and pass any error to the global error handler
const handle = (action, status = 200) => async (req, res, next) => {
  try {
    const result = await action(req);
    return res.status(status).json({ success: true, ...result });
  } catch (error) {
    return next(error);
  }
};

const createRouter = ({
  service,
  name,
  createSchema,
  updateSchema,
  statusSchema,
  extend = () => {},
}) => {
  const router = express.Router();
  const lead = authorizeRoles("admin", "manager");

  router.use(protect);

  // Extra routes first, so "/import" is not read as an ID
  extend(router, { handle, lead });

  router.get("/", handle((req) => service.list(req.user, req.query)));

  router.post(
    "/",
    validate(createSchema),
    handle(
      async (req) => ({
        message: `The ${name} was created`,
        item: await service.create(req.body, req.user),
      }),
      201
    )
  );

  router.get(
    "/:id",
    handle(async (req) => ({ item: await service.get(req.params.id, req.user) }))
  );

  router.put(
    "/:id",
    validate(updateSchema),
    handle(async (req) => ({
      message: `The ${name} was saved`,
      item: await service.update(req.params.id, req.body, req.user),
    }))
  );

  router.patch(
    "/:id/status",
    validate(statusSchema),
    handle(async (req) => ({
      message: "Status updated",
      item: await service.changeStatus(req.params.id, req.body, req.user),
    }))
  );

  router.patch(
    "/:id/assignee",
    lead,
    validate(assigneeSchema),
    handle(async (req) => ({
      message: req.body.assignedTo ? "Assigned" : "Unassigned",
      item: await service.assign(req.params.id, req.body.assignedTo, req.user),
    }))
  );

  router.delete(
    "/:id",
    lead,
    handle(async (req) => {
      await service.remove(req.params.id, req.user);
      return { message: `The ${name} was deleted` };
    })
  );

  return router;
};

module.exports = {
  baseFields,
  ref,
  objectId,
  link,
  text,
  createService,
  createRouter,
  handle,
};
