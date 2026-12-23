const mongoose = require("mongoose");

const Project = require("../projects/project.model");
const Permission = require("../permissions/permission.model");
const User = require("../users/user.model");
const {
  createNotification,
} = require("../notifications/notification.service");
const httpError = require("./httpError");

const isLead = (user) => ["admin", "manager"].includes(user?.role);

const userIdOf = (user) =>
  new mongoose.Types.ObjectId(String(user.userId || user.id || user._id));

const sameId = (a, b) =>
  Boolean(a && b) && String(a._id || a) === String(b._id || b);

const checkObjectId = (id, message = "Invalid ID") => {
  if (!mongoose.isValidObjectId(id)) throw httpError(400, message);
};

// Projects a person can open
const projectFilter = (user) => {
  const filter = { deleted: { $ne: true } };

  if (!isLead(user)) {
    const id = userIdOf(user);
    filter.$or = [{ createdBy: id }, { members: id }];
  }

  return filter;
};

const hasPage = async (user, page) => {
  if (isLead(user)) return true;

  const record = await Permission.findOne({ user: userIdOf(user) }).lean();

  // A missing key on an older record means the page is on
  return record?.permissions?.[page] !== false;
};

/*
| Which records a person can see:
| - admin and manager: everything
| - user: records in their projects, records they created,
|   and ALWAYS whatever is assigned to them, even with the page switched off
*/
const visibleFilter = async (user, page, ownerField = "createdBy") => {
  const deletedProjects = await Project.find({ deleted: true }).distinct("_id");

  const filter = {
    isDeleted: { $ne: true },
    project: { $nin: deletedProjects },
  };

  if (isLead(user)) return filter;

  const id = userIdOf(user);
  const conditions = [{ assignedTo: id }];

  if (await hasPage(user, page)) {
    const projects = await Project.find(projectFilter(user)).distinct("_id");
    conditions.push({ [ownerField]: id }, { project: { $in: projects } });
  }

  filter.$and = [{ $or: conditions }];

  return filter;
};

// Check a person may add records to a project
const checkProjectAccess = async (projectId, user) => {
  checkObjectId(projectId, "Invalid project ID");

  const project = await Project.findOne({
    _id: projectId,
    ...projectFilter(user),
  });

  if (!project) {
    throw httpError(404, "Project not found, or you are not a member of it");
  }

  return project;
};

const LINK_MODELS = {
  module: "Module",
  story: "Story",
  testCase: "TestCase",
  defect: "Defect",
};

// Links are optional, but a link must point inside the same project
const checkLinks = async (data, projectId) => {
  for (const [field, modelName] of Object.entries(LINK_MODELS)) {
    if (data[field] === "") data[field] = null;
    if (!data[field]) continue;

    const found = await mongoose.model(modelName).exists({
      _id: data[field],
      project: projectId,
      isDeleted: { $ne: true },
    });

    if (!found) {
      throw httpError(400, `The linked ${field} is not in this project`);
    }
  }
};

const checkAssignee = async (userId) => {
  checkObjectId(userId, "Invalid employee ID");

  const user = await User.findById(userId);

  if (!user) throw httpError(404, "Assigned employee not found");

  if (user.isActive === false) {
    throw httpError(400, "Cannot assign work to an inactive employee");
  }

  return user;
};

const notify = async (data) => {
  try {
    await createNotification(data);
  } catch (error) {
    // The work itself is already saved, so do not fail the request
    console.error("Notification error:", error);
  }
};

// Give the person access to the project and tell them about the work
const afterAssign = async ({ projectId, assignee, actor, type, text, link }) => {
  await Project.updateOne(
    { _id: projectId },
    { $addToSet: { members: assignee } }
  );

  if (!sameId(assignee, userIdOf(actor))) {
    await notify({ user: assignee, message: text, type, link });
  }
};

const escapeRegex = (value = "") =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

module.exports = {
  isLead,
  userIdOf,
  sameId,
  checkObjectId,
  projectFilter,
  hasPage,
  visibleFilter,
  checkProjectAccess,
  checkLinks,
  checkAssignee,
  afterAssign,
  notify,
  escapeRegex,
};
