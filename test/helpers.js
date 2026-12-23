const fs = require("fs");
const os = require("os");
const path = require("path");
const mongoose = require("mongoose");
const request = require("supertest");
const { MongoMemoryServer } = require("mongodb-memory-server");

// Tests use a temporary database and folder, never the real ones
process.env.JWT_SECRET = "test-secret";
process.env.PRIVATE_UPLOAD_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "defect-files-"));

const app = require("../src/app");
const User = require("../src/users/user.model");

let database;

const start = async () => {
  database = await MongoMemoryServer.create();
  await mongoose.connect(database.getUri());
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
};

const stop = async () => {
  await mongoose.disconnect();
  await database.stop();
  fs.rmSync(process.env.PRIVATE_UPLOAD_DIR, { recursive: true, force: true });
};

// Register through the API, then log in again so the token has the right role
const person = async (name, role = "user") => {
  const login = { email: `${name.toLowerCase()}@example.com`, password: "secret123" };
  await request(app).post("/api/auth/register").send({ name, ...login }).expect(201);
  await User.updateOne({ email: login.email }, { role });
  const { body } = await request(app).post("/api/auth/login").send(login).expect(200);

  const call = (method) => (url) =>
    request(app)[method](`/api${url}`).set("Authorization", `Bearer ${body.token}`);

  return {
    id: body.user.id,
    get: call("get"),
    post: call("post"),
    put: call("put"),
    patch: call("patch"),
    delete: call("delete"),
  };
};

module.exports = { app, request, start, stop, person };
