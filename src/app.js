const express = require("express");
const cors = require("cors");
const path = require("path");

// Route imports
const authRoutes = require(
  "./auth/auth.routes"
);

const dashboardRoutes = require(
  "./dashboard/dashboard.routes"
);

const projectRoutes = require(
  "./projects/project.routes"
);

const taskRoutes = require(
  "./tasks/task.routes"
);

const userRoutes = require(
  "./users/user.routes"
);

const settingsRoutes = require(
  "./settings/settings.routes"
);

const notificationRoutes = require(
  "./notifications/notification.routes"
);

const reportRoutes = require(
  "./reports/report.routes"
);

const uploadRoutes = require(
  "./uploads/upload.routes"
);

const permissionRoutes = require(
  "./permissions/permission.routes"
);

const moduleRoutes = require(
  "./modules/module.routes"
);

const storyRoutes = require(
  "./stories/story.routes"
);

const testCaseRoutes = require(
  "./testcases/testcase.routes"
);

const defectRoutes = require(
  "./defects/defect.routes"
);

const myWorkRoutes = require(
  "./mywork/mywork.routes"
);

const app = express();

/*
|--------------------------------------------------------------------------
| CORS
|--------------------------------------------------------------------------
*/

app.use(
  cors({
    origin: "http://localhost:4200",

    methods: [
      "GET",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
      "OPTIONS",
    ],

    allowedHeaders: [
      "Content-Type",
      "Authorization",
    ],

    credentials: true,
  })
);

/*
|--------------------------------------------------------------------------
| Request body middleware
|--------------------------------------------------------------------------
*/

app.use(express.json());

app.use(
  express.urlencoded({
    extended: true,
  })
);

/*
|--------------------------------------------------------------------------
| Public uploaded files
|--------------------------------------------------------------------------
*/

app.use(
  "/uploads",
  express.static(
    path.join(
      process.cwd(),
      "uploads"
    )
  )
);

/*
|--------------------------------------------------------------------------
| API test route
|--------------------------------------------------------------------------
*/

app.get("/", (req, res) => {
  return res.status(200).json({
    success: true,
    message:
      "Task Management API is running",
  });
});

/*
|--------------------------------------------------------------------------
| API routes
|--------------------------------------------------------------------------
*/

app.use(
  "/api/auth",
  authRoutes
);

app.use(
  "/api/dashboard",
  dashboardRoutes
);

app.use(
  "/api/projects",
  projectRoutes
);

app.use(
  "/api/tasks",
  taskRoutes
);

app.use(
  "/api/users",
  userRoutes
);

app.use(
  "/api/settings",
  settingsRoutes
);

app.use(
  "/api/notifications",
  notificationRoutes
);

app.use(
  "/api/reports",
  reportRoutes
);

app.use(
  "/api/uploads",
  uploadRoutes
);

app.use(
  "/api/permissions",
  permissionRoutes
);

app.use("/api/modules", moduleRoutes);
app.use("/api/epics", require("./epics/epic.routes"));
app.use("/api/features", require("./features/feature.routes"));
app.use("/api/planning", require("./planning/planning.routes"));
app.use("/api/links", require("./links/link.routes"));
app.use("/api/stories", storyRoutes);
app.use("/api/testcases", testCaseRoutes);
app.use("/api/defects", defectRoutes);
app.use("/api/my-work", myWorkRoutes);

/*
|--------------------------------------------------------------------------
| Invalid route handler
|--------------------------------------------------------------------------
*/

app.use((req, res) => {
  return res.status(404).json({
    success: false,
    message: `API route not found: ${req.method} ${req.originalUrl}`,
  });
});

/*
|--------------------------------------------------------------------------
| Global application error handler
|--------------------------------------------------------------------------
*/

app.use(
  (error, req, res, next) => {
    const statusCode =
      error.statusCode ||
      error.status ||
      500;

    // Expected errors (wrong input, no access) are not server problems
    if (statusCode >= 500) {
      console.error(
        "Application error:",
        error
      );
    }

    return res
      .status(statusCode)
      .json({
        success: false,
        message:
          error.message ||
          "Something went wrong",
      });
  }
);

module.exports = app;