const express = require("express");
const Joi = require("joi");

const { protect, authorizeRoles } = require("../auth/auth.middleware");
const validate = require("../middleware/validate.middleware");
const { handle, objectId, text } = require("../utils/workItem");
const service = require("./module.service");

const name = Joi.string().trim().min(2).max(100);
const createSchema = Joi.object({
  name: name.required(),
  description: text(1000),
  project: objectId.required(),
});
const updateSchema = Joi.object({ name, description: text(1000) }).min(1);

const router = express.Router();
const lead = authorizeRoles("admin", "manager");

router.use(protect);

router.get(
  "/",
  handle(async (req) => ({ modules: await service.findModules(req.user, req.query.project) }))
);

router.post(
  "/",
  lead,
  validate(createSchema),
  handle(async (req) => ({ module: await service.createModule(req.body, req.user) }), 201)
);

router.put(
  "/:id",
  lead,
  validate(updateSchema),
  handle(async (req) => ({ module: await service.updateModule(req.params.id, req.body) }))
);

router.delete(
  "/:id",
  lead,
  handle(async (req) => {
    await service.deleteModule(req.params.id);
    return { message: "Module deleted" };
  })
);

module.exports = router;
