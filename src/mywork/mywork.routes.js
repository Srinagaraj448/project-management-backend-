const express = require("express");

const { protect } = require("../auth/auth.middleware");
const { handle } = require("../utils/workItem");
const { userIdOf } = require("../utils/access");
const Project = require("../projects/project.model");
const Task = require("../tasks/task.model");
const Story = require("../stories/story.model");
const TestCase = require("../testcases/testcase.model");
const Defect = require("../defects/defect.model");

/*
| Everything assigned to the logged-in person.
| Page permissions are not checked here on purpose:
| assigned work must always be visible to its assignee.
*/
const findMyWork = async (user) => {
  const deletedProjects = await Project.find({ deleted: true }).distinct("_id");
  const filter = {
    assignedTo: userIdOf(user),
    isDeleted: { $ne: true },
    project: { $nin: deletedProjects },
  };

  const find = (Model) =>
    Model.find(filter)
      .select("-history -comments -statusHistory")
      .populate("project", "name")
      .populate("module", "name")
      .populate({
        path: Model === Defect ? "reportedBy" : "createdBy",
        select: "name",
      })
      .sort({ updatedAt: -1 })
      .limit(500);

  const [stories, tasks, testCases, defects] = await Promise.all(
    [Story, Task, TestCase, Defect].map(find)
  );

  const open =
    stories.filter((item) => item.status !== "Done").length +
    tasks.filter((item) => item.status !== "Completed").length +
    testCases.filter((item) => item.status === "Not Run").length +
    defects.filter((item) => !Defect.CLOSED_STATUSES.includes(item.status)).length;

  return { stories, tasks, testCases, defects, open };
};

const router = express.Router();

router.get("/", protect, handle((req) => findMyWork(req.user)));

module.exports = router;
