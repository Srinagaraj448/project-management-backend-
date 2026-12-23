const mongoose = require("mongoose");

const Counter =
  mongoose.models.Counter ||
  mongoose.model(
    "Counter",
    new mongoose.Schema({
      _id: String,
      seq: { type: Number, default: 0 },
    })
  );

const numberOf = (value) => Number(String(value || "").replace(/\D/g, "")) || 0;

// Highest number already used, so existing records are never duplicated
const highestExisting = async (Model, field, filter) => {
  const rows = await Model.find({ ...filter, [field]: /\d+$/ })
    .select(field)
    .lean();

  return rows.reduce((max, row) => Math.max(max, numberOf(row[field])), 0);
};

/*
| Atomic number generator: two people creating at the same moment
| can never receive the same ID.
*/
const nextId = async ({ key, prefix, pad = 4, Model, field, filter = {} }) => {
  if (!(await Counter.exists({ _id: key }))) {
    const seq = await highestExisting(Model, field, filter);

    try {
      await Counter.create({ _id: key, seq });
    } catch (error) {
      // Another request created the counter first
      if (error.code !== 11000) throw error;
    }
  }

  const counter = await Counter.findByIdAndUpdate(
    key,
    { $inc: { seq: 1 } },
    { returnDocument: "after" }
  );

  return `${prefix}${String(counter.seq).padStart(pad, "0")}`;
};

// Move a counter forward after records arrive with their own IDs (Excel import)
const raiseCounter = (key, seq) =>
  Counter.updateOne({ _id: key }, { $max: { seq } }, { upsert: true });

module.exports = { nextId, raiseCounter, numberOf };
