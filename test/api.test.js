const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");

const { app, request, start, stop, person } = require("./helpers");

let admin, manager, asha, ravi, outsider;
let project, other;

const PNG = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.alloc(64)]);
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypisom"), Buffer.alloc(64)]);

const create = async (who, url, data) => {
  const { body } = await who.post(url).send(data).expect(201);
  return body.item || body.task || body.project || body.module;
};

before(async () => {
  await start();
  admin = await person("Admin", "admin");
  manager = await person("Manager", "manager");
  asha = await person("Asha");
  ravi = await person("Ravi");
  outsider = await person("Outsider");
  project = await create(admin, "/projects", { name: "ArkaServe", description: "App", members: [asha.id] });
  other = await create(admin, "/projects", { name: "Other", description: "Other" });
});
after(stop);

test("registering with role admin still creates a normal user", async () => {
  const { body } = await request(app)
    .post("/api/auth/register")
    .send({ name: "Sneaky", email: "sneaky@example.com", password: "secret123", role: "admin" })
    .expect(201);
  assert.equal(body.user.role, "user");
});

test("tasks can be created, numbered, left unassigned and unassigned again", async () => {
  const first = await create(admin, "/tasks", { title: "First task", project: project._id });
  assert.equal(first.taskId, "TASK-0001");
  assert.equal(first.assignedTo, null);

  await admin.patch(`/tasks/${first._id}/assignee`).send({ assignedTo: asha.id }).expect(200);
  const { body } = await admin.patch(`/tasks/${first._id}/assignee`).send({ assignedTo: null }).expect(200);
  assert.equal(body.task.assignedTo, null);
  await admin.put(`/tasks/${first._id}`).send({ title: "Renamed task" }).expect(200);
});

test("simultaneous creates never share an ID", async () => {
  const made = await Promise.all(
    Array.from({ length: 12 }, (_, i) => create(admin, "/defects", { title: `Parallel ${i}`, project: other._id }))
  );
  assert.equal(new Set(made.map((item) => item.defectId)).size, 12);
});

test("projects: members and managers can see them, outsiders cannot", async () => {
  const names = async (who) => (await who.get("/projects").expect(200)).body.projects.map((p) => p.name);
  assert.deepEqual(await names(asha), ["ArkaServe"]);
  assert.equal((await names(manager)).length, 2);
  assert.deepEqual(await names(outsider), []);
  await asha.get(`/projects/${project._id}`).expect(200);
  await outsider.get(`/projects/${project._id}`).expect(404);
  await asha.put(`/projects/${project._id}`).send({ name: "Mine" }).expect(403);
  await manager.put(`/projects/${project._id}`).send({ status: "In Progress" }).expect(200);
  await manager.put(`/projects/${project._id}`).send({ status: "Wrong" }).expect(400);
});

test("changing one permission keeps the others", async () => {
  await admin.put(`/permissions/${ravi.id}`).send({ permissions: { reports: true } }).expect(200);
  await admin.put(`/permissions/${ravi.id}`).send({ permissions: { tasks: false } }).expect(200);
  const { permissions } = (await admin.get(`/permissions/${ravi.id}`).expect(200)).body.data;
  assert.equal(permissions.reports, true);
  assert.equal(permissions.tasks, false);
  assert.equal(permissions.defects, true);
  await admin.put(`/permissions/${ravi.id}`).send({ permissions: { tasks: true, reports: false } }).expect(200);
});

test("links are optional, but must be in the same project", async () => {
  for (const [url, data] of [
    ["/stories", { title: "Plain story" }],
    ["/testcases", { scenario: "Plain test" }],
    ["/defects", { title: "Plain defect" }],
  ]) {
    await create(asha, url, { ...data, project: project._id });
  }

  const foreign = await create(admin, "/stories", { title: "Foreign story", project: other._id });
  const send = { title: "Linked", project: project._id, story: foreign._id };
  await admin.post("/defects").send(send).expect(400);
  await admin.post("/tasks").send(send).expect(400);

  const module = await create(admin, "/modules", { name: "Login", project: project._id });
  await admin.post("/modules").send({ name: "Login", project: project._id }).expect(409);
  const linked = await create(asha, "/defects", { title: "Good link", project: project._id, module: module._id });
  assert.equal(linked.module.name, "Login");
  await admin.delete(`/modules/${module._id}`).expect(200);
  assert.equal((await asha.get(`/defects/${linked._id}`)).body.item.module, null);
});

test("outsiders cannot see or add records, users cannot assign or delete", async () => {
  const defect = await create(asha, "/defects", { title: "Private one", project: project._id });
  await outsider.get(`/defects/${defect._id}`).expect(404);
  assert.equal((await outsider.get("/defects")).body.items.length, 0);
  await outsider.post("/defects").send({ title: "Not a member", project: project._id }).expect(404);
  await asha.patch(`/defects/${defect._id}/assignee`).send({ assignedTo: asha.id }).expect(403);
  await asha.post("/defects").send({ title: "Self assign", project: project._id, assignedTo: asha.id }).expect(403);
  await asha.delete(`/defects/${defect._id}`).expect(403);
  await request(app).get("/api/defects").expect(401);
});

test("assigned work is always visible to the assignee, even with pages switched off", async () => {
  const off = { stories: false, tasks: false, testCases: false, defects: false, projects: false };
  await admin.put(`/permissions/${ravi.id}`).send({ permissions: off }).expect(200);

  const kinds = [
    ["/stories", "stories", { title: "Story for Ravi" }, "Dev In Progress"],
    ["/tasks", "tasks", { title: "Task for Ravi" }, "In Progress"],
    ["/testcases", "testCases", { scenario: "Test for Ravi" }, "Pass"],
    ["/defects", "defects", { title: "Defect for Ravi" }, "Resolved"],
  ];

  for (const [url, key, data, status] of kinds) {
    const item = await create(admin, url, { ...data, project: other._id });
    await create(admin, url, { ...data, project: other._id });
    await ravi.get(`${url}/${item._id}`).expect(404);

    await manager.patch(`${url}/${item._id}/assignee`).send({ assignedTo: ravi.id }).expect(200);
    await ravi.get(`${url}/${item._id}`).expect(200);
    await ravi.patch(`${url}/${item._id}/status`).send({ status }).expect(200);

    const mine = (await ravi.get("/my-work").expect(200)).body[key];
    assert.deepEqual(mine.map((row) => row._id), [item._id], key);

    const listed = (await ravi.get(url).expect(200)).body;
    assert.equal((listed.items || listed.tasks).length, 1, `${key}: only assigned work with the page off`);

    const notes = (await ravi.get("/notifications")).body.notifications;
    assert.ok(notes.some((note) => note.link.endsWith(item._id)), `${key} notification`);

    await manager.patch(`${url}/${item._id}/assignee`).send({ assignedTo: asha.id }).expect(200);
    assert.equal((await ravi.get("/my-work")).body[key].length, 0);
    assert.ok((await asha.get("/my-work")).body[key].some((row) => row._id === item._id));
    await ravi.get(`${url}/${item._id}`).expect(404);
  }
});

test("defect status rules", async () => {
  const defect = await create(asha, "/defects", { title: "Flow", project: project._id });
  const move = (who, status, note) => who.patch(`/defects/${defect._id}/status`).send({ status, note });

  assert.equal(defect.status, "New");
  await move(asha, "Fixed").expect(403);
  await move(admin, "Assigned").expect(400);

  const assigned = await admin.patch(`/defects/${defect._id}/assignee`).send({ assignedTo: outsider.id }).expect(200);
  assert.equal(assigned.body.item.status, "Assigned");

  await move(outsider, "Reopened").expect(403);
  await move(outsider, "Resolved").expect(200);
  await move(outsider, "Fixed").expect(200);
  await move(outsider, "Closed").expect(403);
  assert.ok((await asha.get("/notifications")).body.notifications.some((n) => n.message.includes("marked Fixed")));

  await move(asha, "Closed").expect(200);
  await move(outsider, "Fixed").expect(400);
  await move(outsider, "Open").expect(400);
  await move(asha, "Reopened").expect(400);
  const reopened = await move(asha, "Reopened", "Still broken").expect(200);
  assert.ok(reopened.body.item.history.some((row) => row.note === "Still broken" && row.by.name === "Asha"));

  const open = async () => (await admin.get(`/reports/quality?project=${project._id}`)).body.report.openDefects;
  const count = await open();
  for (const status of ["Duplicate", "Rejected", "Not a Defect"]) {
    await move(outsider, status).expect(200);
    assert.equal(await open(), count - 1, `${status} is no longer open`);
  }
  await move(admin, "Deferred").expect(200);
  assert.equal(await open(), count);

  await outsider.post(`/defects/${defect._id}/comments`).send({ text: "Looking" }).expect(201);
});

test("inactive people cannot be assigned", async () => {
  const gone = await person("Gone");
  await admin.patch(`/users/${gone.id}/status`).send({ isActive: false }).expect(200);
  await admin.post("/defects").send({ title: "For nobody", project: project._id, assignedTo: gone.id }).expect(400);
});

test("defect images and videos", async () => {
  // A new person: being assigned work earlier made Outsider a member
  const outsider = await person("Stranger");
  const defect = await create(asha, "/defects", { title: "With files", project: project._id });
  const url = `/defects/${defect._id}/attachments`;
  const send = (who, bytes, name) => who.post(url).attach("file", bytes, name);
  const stored = () => fs.readdirSync(process.env.PRIVATE_UPLOAD_DIR).length;

  await send(asha, PNG, "screen.png").expect(201);
  const { body } = await send(asha, MP4, "recording.mp4").expect(201);
  assert.deepEqual(body.item.attachments.map((file) => file.kind), ["image", "video"]);

  const [image, video] = body.item.attachments;
  const opened = await asha.get(`${url}/${image._id}`).expect(200).expect("Content-Type", /image\/png/);
  assert.ok(opened.body.equals(PNG));
  await asha.get(`${url}/${video._id}`).set("Range", "bytes=0-9").expect(206);
  await outsider.get(`${url}/${image._id}`).expect(404);
  await request(app).get(`/api${url}/${image._id}`).expect(401);
  await request(app).get(`/uploads/${image.fileName}`).expect(404);

  await send(outsider, PNG, "a.png").expect(404);
  await send(asha, Buffer.from("MZ not an image at all"), "fake.png").expect(400);
  await send(asha, Buffer.from("<svg onload=alert(1)></svg>"), "a.svg").expect(400);
  await send(asha, Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]), "big.png").expect(400);
  await send(asha, Buffer.concat([MP4, Buffer.alloc(50 * 1024 * 1024)]), "big.mp4").expect(400);
  assert.equal(stored(), 2, "rejected files are not kept");

  await Promise.all([1, 2, 3, 4, 5].map((n) => send(admin, PNG, `${n}.png`)));
  const now = (await asha.get(`/defects/${defect._id}`)).body.item.attachments;
  assert.equal(now.length, 5);
  assert.equal(stored(), 5);
  await send(admin, PNG, "sixth.png").expect(400);

  await asha.delete(`${url}/${now[4]._id}`).expect(403);
  await asha.delete(`${url}/${image._id}`).expect(200);
  assert.equal(stored(), 4);
});

test("bad input gives 400, not a server error", async () => {
  await admin.get("/defects/not-an-id").expect(400);
  await admin.get("/projects/not-an-id").expect(400);
  await admin.get("/defects?project=wrong").expect(400);
  await admin.post("/defects").send({ project: project._id }).expect(400);
});

test("deleting a project hides its records", async () => {
  const doomed = await create(admin, "/projects", { name: "Doomed", description: "x" });
  const defect = await create(admin, "/defects", { title: "Inside", project: doomed._id, assignedTo: asha.id });
  await admin.delete(`/projects/${doomed._id}`).expect(200);
  await admin.get(`/defects/${defect._id}`).expect(404);
  assert.ok(!(await asha.get("/my-work")).body.defects.some((row) => row._id === defect._id));
});

test("dashboard and reports load for every role", async () => {
  for (const who of [admin, manager, asha, outsider]) {
    for (const url of ["/dashboard", "/reports/dashboard", "/reports/quality", "/reports/monthly-tasks",
      "/reports/task-status", "/reports/project-status", "/reports/employee-performance", "/reports/summary"]) {
      await who.get(url).expect(200);
    }
  }
});
