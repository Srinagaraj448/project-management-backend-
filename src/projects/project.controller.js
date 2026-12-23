const mongoose = require("mongoose");
const { isLead } = require("../utils/access");

const {
  createProject,
  findProjects,
  findProjectById,
  updateProjectById,
  deleteProjectById,
} = require("./project.service");

const PROJECT_FIELDS = [
  "name",
  "description",
  "status",
  "priority",
  "startDate",
  "endDate",
  "members",
];

// Take only known fields from the request
const readFields = (body = {}) => {
  const data = {};

  PROJECT_FIELDS.forEach((field) => {
    if (body[field] !== undefined) {
      data[field] = body[field] === "" ? null : body[field];
    }
  });

  return data;
};

const checkId = (req, res, next) =>
  mongoose.isValidObjectId(req.params.id)
    ? next()
    : res.status(400).json({
        success: false,
        message: "Invalid project ID",
      });

const errorStatus = (error) =>
  ["ValidationError", "CastError"].includes(error.name)
    ? 400
    : 500;

// Create project
const addProject = async (req, res) => {
  try {
    const {
      name,
      description,
      status,
    } = req.body;

    if (!name || !description) {
      return res.status(400).json({
        success: false,
        message:
          "Project name and description are required",
      });
    }

    const project = await createProject(
      {
        ...readFields(req.body),
        status: status || "New",
      },
      req.user.userId
    );

    return res.status(201).json({
      success: true,
      message:
        "Project created successfully",
      project,
    });
  } catch (error) {
    console.error(
      "Create project error:",
      error
    );

    return res.status(errorStatus(error)).json({
      success: false,
      message:
        errorStatus(error) === 400
          ? error.message
          : "Unable to create project",
    });
  }
};

// Get all projects
const getProjects = async (req, res) => {
  try {
    const projects =
      await findProjects(req.user);

    return res.status(200).json({
      success: true,
      projects,
    });
  } catch (error) {
    console.error(
      "Get projects error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to get projects",
    });
  }
};

// Get one project
const getProject = async (req, res) => {
  try {
    const project =
      await findProjectById(
        req.params.id,
        req.user
      );

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    return res.status(200).json({
      success: true,
      project,
    });
  } catch (error) {
    console.error(
      "Get project error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to get project",
    });
  }
};

// Update project
const updateProject = async (
  req,
  res
) => {
  try {
    const existingProject =
      await findProjectById(
        req.params.id,
        req.user
      );

    if (!existingProject) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    const ownerId =
      existingProject.createdBy?._id.toString();

    const canUpdate =
      ownerId === req.user.userId ||
      isLead(req.user);

    if (!canUpdate) {
      return res.status(403).json({
        success: false,
        message:
          "You cannot update this project",
      });
    }

    const updateData = readFields(req.body);

    const project =
      await updateProjectById(
        req.params.id,
        updateData
      );

    return res.status(200).json({
      success: true,
      message:
        "Project updated successfully",
      project,
    });
  } catch (error) {
    console.error(
      "Update project error:",
      error
    );

    return res.status(errorStatus(error)).json({
      success: false,
      message:
        errorStatus(error) === 400
          ? error.message
          : "Unable to update project",
    });
  }
};

// Delete project
const deleteProject = async (
  req,
  res
) => {
  try {
    const existingProject =
      await findProjectById(
        req.params.id,
        req.user
      );

    if (!existingProject) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    const ownerId =
      existingProject.createdBy?._id.toString();

    const canDelete =
      ownerId === req.user.userId ||
      isLead(req.user);

    if (!canDelete) {
      return res.status(403).json({
        success: false,
        message:
          "You cannot delete this project",
      });
    }

    await deleteProjectById(
      req.params.id
    );

    return res.status(200).json({
      success: true,
      message:
        "Project deleted successfully",
    });
  } catch (error) {
    console.error(
      "Delete project error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Unable to delete project",
    });
  }
};

module.exports = {
  checkId,
  addProject,
  getProjects,
  getProject,
  updateProject,
  deleteProject,
};