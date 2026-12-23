const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");

const { start, stop, person } = require("./helpers");

let admin, asha, outsider, project, other;
let epic, feature, story, release, sprint;

const create = async (who, url, data) => {
  const { body } = await who.post(url).send(data).expect(201);
  return body.item || body.plan || body.project;
};
const get = async (who, url) => (await who.get(url).expect(200)).body;

before(async () => {
  await start();
  admin = await person("Admin", "admin");
  asha = await person("Asha");
  outsider = await person("Outsider");
  project = await create(admin, "/projects", { name: "HR", description: "HR", members: [asha.id] });
  other = await create(admin, "/projects", { name: "Other", description: "Other" });

  release = await create(admin, "/planning/releases", { name: "Release 1", project: project._id });
  sprint = await create(admin, "/planning/sprints", { name: "Phase 1", project: project._id, release: release._id });
  epic = await create(admin, "/epics", { title: "Initial Release", project: project._id });
  feature = await create(admin, "/features", { title: "Permissions", project: project._id, epic: epic._id });
  story = await create(asha, "/stories", {
    title: "Scope level permissions", project: project._id, feature: feature._id, sprint: sprint._id,
    labels: ["admin"], team: "Core", estimatedEffort: 16,
  });
});
after(stop);

test("a feature sets the epic, a sprint sets the release", async () => {
  assert.equal(epic.epicId, "EP-0001");
  assert.equal(feature.featureId, "FE-0001");
  assert.equal(story.epic._id, epic._id);
  assert.equal(story.release.name, "Release 1");

  const second = await create(admin, "/epics", { title: "Second epic", project: project._id });
  let { item } = (await admin.put(`/stories/${story._id}`).send({ epic: second._id }).expect(200)).body;
  assert.equal(item.feature, null, "leaves a feature of another epic");

  item = (await admin.put(`/stories/${story._id}`).send({ feature: feature._id }).expect(200)).body.item;
  assert.equal(item.epic._id, epic._id);
  await admin.put(`/features/${feature._id}`).send({ epic: second._id }).expect(200);
  assert.equal((await get(admin, `/stories/${story._id}`)).item.epic._id, second._id, "stories follow the feature");
});

test("links stay inside one project", async () => {
  const foreign = await create(admin, "/planning/sprints", { name: "Phase 1", project: other._id });
  await admin.put(`/stories/${story._id}`).send({ sprint: foreign._id }).expect(400);
  await admin.post("/planning/sprints").send({ name: "Bad", project: other._id, release: release._id }).expect(400);
});

test("only leads plan, dates must make sense, names are unique", async () => {
  await asha.post("/planning/releases").send({ name: "Mine", project: project._id }).expect(403);
  await admin.post("/planning/releases").send({ name: "Release 1", project: project._id }).expect(409);
  const dates = { startDate: "2026-12-20", endDate: "2026-12-10" };
  await admin.post("/planning/sprints").send({ name: "Dates", project: project._id, ...dates }).expect(400);
  await admin.put(`/stories/${story._id}`).send(dates).expect(400);
  assert.deepEqual((await get(outsider, "/planning/sprints")).plans, []);
});

test("time, comments and files work on stories", async () => {
  await asha.post(`/stories/${story._id}/time`).send({ hours: 3, note: "Design" }).expect(201);
  const { item } = (await asha.post(`/stories/${story._id}/time`).send({ hours: 1.5 }).expect(201)).body;
  assert.equal(item.actualEffort, 4.5);
  await asha.post(`/stories/${story._id}/time`).send({ hours: -2 }).expect(400);
  await asha.put(`/stories/${story._id}`).send({ actualEffort: 0 }).expect(400);
  await asha.post(`/stories/${story._id}/comments`).send({ text: "Looks good" }).expect(201);

  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.alloc(64)]);
  const saved = (await asha.post(`/stories/${story._id}/attachments`).attach("file", png, "a.png").expect(201)).body.item;
  await asha.get(`/stories/${story._id}/attachments/${saved.attachments[0]._id}`).expect(200);
  await outsider.get(`/stories/${story._id}/attachments/${saved.attachments[0]._id}`).expect(404);
  await outsider.post(`/stories/${story._id}/time`).send({ hours: 1 }).expect(404);
});

test("children and linkages show on both records", async () => {
  const defect = await create(asha, "/defects", {
    title: "Upload fails", project: project._id, story: story._id, sprint: sprint._id, category: "Defect", environment: "QA",
  });
  assert.equal(defect.release.name, "Release 1");
  const link = { fromKind: "stories", from: story._id, toKind: "defects", to: defect._id, relation: "Blocks" };
  const { links, children } = (await asha.post("/links").send(link).expect(201)).body;
  assert.equal(children.defects.length, 1);
  assert.equal(links[0].relation, "Blocks");
  const back = await get(asha, `/links/defects/${defect._id}`);
  assert.equal(back.links[0].relation, "Blocked by");
  assert.equal(back.links[0].record.code, "US-0001");

  await asha.post("/links").send(link).expect(409);
  await asha.post("/links").send({ ...link, to: story._id, toKind: "stories" }).expect(400);
  const foreign = await create(admin, "/defects", { title: "Elsewhere", project: other._id });
  await admin.post("/links").send({ ...link, to: foreign._id }).expect(400);
  await asha.post("/links").send({ ...link, to: foreign._id }).expect(404);
  await outsider.get(`/links/stories/${story._id}`).expect(404);
  await asha.get(`/links/constructor/${story._id}`).expect(400);
  await asha.delete(`/links/${links[0]._id}`).expect(200);
});

test("column search, backlog and suggestions", async () => {
  await admin.patch(`/stories/${story._id}/assignee`).send({ assignedTo: asha.id }).expect(200);
  const total = async (query) => (await get(admin, `/stories?${query}`)).pagination.total;
  assert.equal(await total("f_assignedTo=ash"), 1);
  assert.equal(await total("f_assignedTo=nobody"), 0);
  assert.equal(await total("f_storyId=us-&f_title=scope&f_status=back"), 1);
  assert.equal(await total("f_sprint=phase"), 1);
  assert.equal(await total(`sprint=${sprint._id}`), 1);
  assert.equal(await total("backlog=true"), 0);
  assert.equal(await total("f_title=(("), 0);

  const { suggestions } = await get(asha, `/planning/suggestions?project=${project._id}`);
  assert.deepEqual(suggestions.labels, ["admin"]);
  assert.deepEqual(suggestions.team, ["Core"]);
  assert.deepEqual((await get(outsider, "/planning/suggestions")).suggestions.team, []);
});

test("assigned epics and features show in My Work", async () => {
  await admin.patch(`/epics/${epic._id}/assignee`).send({ assignedTo: outsider.id }).expect(200);
  await admin.patch(`/features/${feature._id}/assignee`).send({ assignedTo: outsider.id }).expect(200);
  const work = await get(outsider, "/my-work");
  assert.equal(work.epics.length + work.features.length, 2);
  await outsider.patch(`/epics/${epic._id}/status`).send({ status: "In Progress" }).expect(200);
});

test("deleting plans and parents keeps the work", async () => {
  const [plan] = (await get(admin, `/planning/sprints?project=${project._id}`)).plans;
  assert.equal(plan.stories.total, 1);
  assert.equal(plan.stories.spent, 4.5);
  assert.equal(plan.defects.total, 1);

  await admin.delete(`/planning/sprints/${sprint._id}`).expect(200);
  await admin.delete(`/planning/releases/${release._id}`).expect(200);
  await admin.delete(`/features/${feature._id}`).expect(200);
  const { item } = await get(admin, `/stories/${story._id}`);
  assert.equal(item.sprint, null);
  assert.equal(item.release, null);
  assert.equal(item.feature, null);
});
