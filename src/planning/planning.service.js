const mongoose = require("mongoose");

const { Release, Sprint } = require("./planning.models");
const Project = require("../projects/project.model");
const Defect = require("../defects/defect.model");
const access = require("../utils/access");
const httpError = require("../utils/httpError");

const PLANNED = ["Epic", "Feature", "Story", "Defect"];
const FINISHED = { Story: ["Done"], Defect: Defect.CLOSED_STATUSES };
const SUGGESTED = ["labels", "team", "client", "environment"];

const allowedProjects = async (user, projectId) => {
  if (projectId) access.checkObjectId(projectId, "Invalid project filter");
  const ids = await Project.find(access.projectFilter(user)).distinct("_id");
  return ids.filter((id) => !projectId || access.sameId(id, projectId));
};

const createPlan = ({ Model, field, name }) => {
  const duplicate = (error) => {
    throw error.code === 11000
      ? httpError(409, `This project already has a ${name} with that name`)
      : error;
  };

  const checkDates = ({ startDate, endDate }) => {
    if (startDate && endDate && new Date(endDate) < new Date(startDate)) {
      throw httpError(400, "The end date is before the start date");
    }
  };

  const find = async (user, projectId) => {
    const projects = await allowedProjects(user, projectId);
    const items = await Model.find({ project: { $in: projects } })
      .populate("project", "name")
      .populate(field === "sprint" ? { path: "release", select: "name" } : [])
      .sort({ startDate: 1, createdAt: 1 })
      .lean();

    const counts = {};
    await Promise.all(
      Object.entries(FINISHED).map(async ([model, finished]) => {
        const rows = await mongoose.model(model).aggregate([
          { $match: { project: { $in: projects }, [field]: { $ne: null }, isDeleted: { $ne: true } } },
          {
            $group: {
              _id: `$${field}`,
              total: { $sum: 1 },
              done: { $sum: { $cond: [{ $in: ["$status", finished] }, 1, 0] } },
              hours: { $sum: "$estimatedEffort" },
              spent: { $sum: "$actualEffort" },
            },
          },
        ]);
        rows.forEach(({ _id, ...row }) => {
          counts[_id] = { ...counts[_id], [model]: row };
        });
      })
    );

    const none = { total: 0, done: 0, hours: 0, spent: 0 };
    return items.map((item) => {
      const { Story: stories = none, Defect: defects = none } = counts[item._id] || {};
      return { ...item, stories, defects };
    });
  };

  const create = async (data, user) => {
    await access.checkProjectAccess(data.project, user);
    await access.checkLinks(data, data.project);
    checkDates(data);
    return Model.create({ ...data, createdBy: access.userIdOf(user) }).catch(duplicate);
  };

  const load = async (id) => {
    access.checkObjectId(id, `Invalid ${name} ID`);
    const item = await Model.findById(id);
    if (!item) throw httpError(404, `The ${name} was not found`);
    return item;
  };

  const update = async (id, data) => {
    const item = await load(id);
    await access.checkLinks(data, item.project);
    item.set(data);
    checkDates(item);
    const moved = field === "sprint" && item.isModified("release");
    await item.save().catch(duplicate);

    // Work in a sprint always belongs to the release of that sprint
    if (moved) {
      await Promise.all(
        PLANNED.map((model) =>
          mongoose.model(model).updateMany({ sprint: id }, { $set: { release: item.release } })
        )
      );
    }
    return item;
  };

  // The work is kept, it just goes back to the backlog
  const remove = async (id) => {
    await (await load(id)).deleteOne();
    const models = field === "release" ? [...PLANNED, "Sprint"] : PLANNED;
    await Promise.all(
      models.map((model) =>
        mongoose.model(model).updateMany({ [field]: id }, { $set: { [field]: null } })
      )
    );
  };

  return { find, create, update, remove };
};

// Values already used in a project, offered while typing
const suggestions = async (user, projectId) => {
  const project = { $in: await allowedProjects(user, projectId) };
  const result = {};

  await Promise.all(
    SUGGESTED.map(async (field) => {
      const lists = await Promise.all(
        PLANNED.map((model) => mongoose.model(model))
          .filter((Model) => Model.schema.path(field))
          .map((Model) => Model.distinct(field, { project, isDeleted: { $ne: true } }))
      );
      result[field] = [...new Set(lists.flat())].filter(Boolean).sort();
    })
  );

  return result;
};

module.exports = {
  releases: createPlan({ Model: Release, field: "release", name: "release" }),
  sprints: createPlan({ Model: Sprint, field: "sprint", name: "sprint" }),
  suggestions,
};
