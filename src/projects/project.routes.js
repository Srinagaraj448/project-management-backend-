const express = require("express");

const {
  checkId,
  addProject,
  getProjects,
  getProject,
  updateProject,
  deleteProject,
} = require("./project.controller");

const {
  protect,
} = require("../auth/auth.middleware");

const router = express.Router();

// Every project route requires login
router.use(protect);

// Create and get all projects
router
  .route("/")
  .post(addProject)
  .get(getProjects);

// Get, update and delete one project
router
  .route("/:id")
  .all(checkId)
  .get(getProject)
  .put(updateProject)
  .delete(deleteProject);

module.exports = router;