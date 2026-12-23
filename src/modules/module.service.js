const mongoose = require("mongoose");

const Module = require("./module.model");
const Project = require("../projects/project.model");
const access = require("../utils/access");
const httpError = require("../utils/httpError");

const LINKED = { stories: "Story", tasks: "Task", testCases: "TestCase", defects: "Defect" };

const findModules = async (user, projectId) => {
  if (projectId) access.checkObjectId(projectId, "Invalid project filter");

  const projects = await Project.find(access.projectFilter(user)).distinct("_id");
  const allowed = projects.filter((id) => !projectId || access.sameId(id, projectId));

  const modules = await Module.find({ project: { $in: allowed } })
    .sort({ name: 1 })
    .lean();

  const counts = {};

  await Promise.all(
    Object.entries(LINKED).map(async ([key, model]) => {
      const rows = await mongoose.model(model).aggregate([
        { $match: { project: { $in: allowed }, module: { $ne: null }, isDeleted: { $ne: true } } },
        { $group: { _id: "$module", count: { $sum: 1 } } },
      ]);

      rows.forEach((row) => {
        counts[row._id] = { ...counts[row._id], [key]: row.count };
      });
    })
  );

  return modules.map((item) => ({
    ...item,
    counts: { stories: 0, tasks: 0, testCases: 0, defects: 0, ...counts[item._id] },
  }));
};

const duplicate = (error) => {
  throw error.code === 11000
    ? httpError(409, "This project already has a module with that name")
    : error;
};

const createModule = async (data, user) => {
  await access.checkProjectAccess(data.project, user);

  return Module.create({ ...data, createdBy: access.userIdOf(user) }).catch(duplicate);
};

const updateModule = async (id, data) => {
  access.checkObjectId(id, "Invalid module ID");

  const item = await Module.findByIdAndUpdate(id, data, {
    returnDocument: "after",
    runValidators: true,
  }).catch(duplicate);

  if (!item) throw httpError(404, "Module not found");

  return item;
};

// Records in the module are kept, they just no longer belong to a module
const deleteModule = async (id) => {
  access.checkObjectId(id, "Invalid module ID");

  const item = await Module.findByIdAndDelete(id);

  if (!item) throw httpError(404, "Module not found");

  await Promise.all(
    [...Object.values(LINKED), "Epic", "Feature"].map((model) =>
      mongoose.model(model).updateMany({ module: id }, { $set: { module: null } })
    )
  );
};

module.exports = { findModules, createModule, updateModule, deleteModule };
