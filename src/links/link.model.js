const mongoose = require("mongoose");

// How each relation reads from the other record
const RELATIONS = {
  "Relates to": "Relates to",
  Blocks: "Blocked by",
  "Blocked by": "Blocks",
  Duplicates: "Duplicated by",
  "Duplicated by": "Duplicates",
  "Split from": "Split into",
  "Split into": "Split from",
};

const id = { type: mongoose.Schema.Types.ObjectId, required: true };

const linkSchema = new mongoose.Schema(
  {
    relation: { type: String, enum: Object.keys(RELATIONS), required: true },
    fromKind: { type: String, required: true },
    from: id,
    toKind: { type: String, required: true },
    to: id,
    createdBy: { ...id, ref: "User" },
  },
  { timestamps: true }
);

linkSchema.index({ from: 1, to: 1 }, { unique: true });
linkSchema.index({ to: 1 });

module.exports = mongoose.models.Link || mongoose.model("Link", linkSchema);
module.exports.RELATIONS = RELATIONS;
