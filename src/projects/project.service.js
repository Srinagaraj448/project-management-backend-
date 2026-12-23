const Project = require("./project.model");
const {
  projectFilter,
} = require("../utils/access");

// Create a project
const createProject = async (
  projectData,
  userId
) => {
  return Project.create({
    ...projectData,
    createdBy: userId,
  });
};

// Get projects
const findProjects = async (user) => {
  return Project.find(projectFilter(user))
    .populate("members", "name email role isActive")
    .populate(
      "createdBy",
      "name email role"
    )
    .sort({
      createdAt: -1,
    });
};

// Get one project
const findProjectById = async (id, user) => {
  return Project.findOne({
    ...projectFilter(user),
    _id: id,
  })
    .populate(
      "createdBy",
      "name email role"
    )
    .populate(
      "members",
      "name email role isActive"
    );
};

// Update a project
const updateProjectById = async (
  id,
  updateData
) => {
  return Project.findByIdAndUpdate(
    id,
    updateData,
    {
      new: true,
      runValidators: true,
    }
  );
};

// Delete a project
const deleteProjectById = async (id) => {
  // Keep the record so its tasks and defects are not left without a project
  return Project.findByIdAndUpdate(id, {
    deleted: true,
  });
};

module.exports = {
  createProject,
  findProjects,
  findProjectById,
  updateProjectById,
  deleteProjectById,
};