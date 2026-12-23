const express = require("express");
const Joi = require("joi");

const { protect, authorizeRoles } = require("../auth/auth.middleware");
const validate = require("../middleware/validate.middleware");
const { handle, link, objectId, text } = require("../utils/workItem");
const { PLAN_STATUSES } = require("./planning.models");
const service = require("./planning.service");

const router = express.Router();
const lead = authorizeRoles("admin", "manager");
const date = Joi.date().allow(null);

router.use(protect);

router.get(
  "/suggestions",
  handle(async (req) => ({ suggestions: await service.suggestions(req.user, req.query.project) }))
);

for (const [path, extra] of [["releases", {}], ["sprints", { release: link }]]) {
  const plans = service[path];
  const fields = {
    name: Joi.string().trim().min(2).max(100),
    goal: text(1000),
    status: Joi.string().valid(...PLAN_STATUSES),
    startDate: date,
    endDate: date,
    ...extra,
  };

  router.get(
    `/${path}`,
    handle(async (req) => ({ plans: await plans.find(req.user, req.query.project) }))
  );
  router.post(
    `/${path}`,
    lead,
    validate(Joi.object({ ...fields, name: fields.name.required(), project: objectId.required() })),
    handle(async (req) => ({ plan: await plans.create(req.body, req.user) }), 201)
  );
  router.put(
    `/${path}/:id`,
    lead,
    validate(Joi.object(fields).min(1)),
    handle(async (req) => ({ plan: await plans.update(req.params.id, req.body) }))
  );
  router.delete(
    `/${path}/:id`,
    lead,
    handle(async (req) => {
      await plans.remove(req.params.id);
      return { message: "Deleted" };
    })
  );
}

module.exports = router;
