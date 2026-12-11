const mongoose = require('mongoose');

const counterSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    seq: { type: Number, default: 0 },
  },
  { versionKey: false }
);

const Counter = mongoose.model('Counter', counterSchema);

async function getNextSequence(key, session = null) {
  const options = { new: true, upsert: true };
  if (session) options.session = session;
  const doc = await Counter.findByIdAndUpdate(key, { $inc: { seq: 1 } }, options);
  return doc.seq;
}

async function generateCode(key, prefix, padLength = 4, session = null) {
  const seq = await getNextSequence(key, session);
  return `${prefix}${String(seq).padStart(padLength, '0')}`;
}

module.exports = { Counter, getNextSequence, generateCode };
