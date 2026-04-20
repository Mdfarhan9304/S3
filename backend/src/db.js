/**
 * db.js — MongoDB / Mongoose persistence layer
 *
 * Replaces the previous better-sqlite3 implementation.
 * All exported helpers are async and return plain objects
 * so callers (routes, detection) need no changes.
 */

const mongoose = require('mongoose');

const MONGO_URI = process.env.MONGO_URI;

// ─── Connection ────────────────────────────────────────────────────────────────

async function connectDB() {
  try {
    if (!MONGO_URI) {
      throw new Error('MONGO_URI is not set. Check your backend/.env file.');
    }
    await mongoose.connect(MONGO_URI, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`✅ MongoDB connected → ${MONGO_URI}`);
  } catch (err) {
    console.error('❌ MongoDB connection failed:', err.message);
    console.error('   Make sure MongoDB is running: mongod --dbpath /data/db');
    process.exit(1);
  }
}

// ─── Schemas ───────────────────────────────────────────────────────────────────

const eventSchema = new mongoose.Schema(
  {
    session_id:  { type: String, required: true, index: true },
    timestamp:   { type: Number, required: true },
    step:        { type: Number, required: true },
    action:      { type: String, required: true },
    input:       { type: String, default: '' },
    output:      { type: String, default: '' },
    file:        { type: String, default: null },
    status:      { type: String, default: 'unknown' },
    received_at: { type: Number, required: true },
  },
  { versionKey: false }
);


eventSchema.index(
  { session_id: 1, timestamp: 1, step: 1, action: 1 },
  { unique: true }
);
eventSchema.index({ session_id: 1, step: 1, timestamp: 1 });

const sessionSchema = new mongoose.Schema(
  {
    session_id:          { type: String, required: true, unique: true },
    status:              { type: String, default: 'healthy' },
    total_steps:         { type: Number, default: 0 },
    success_count:       { type: Number, default: 0 },
    failure_count:       { type: Number, default: 0 },
    action_distribution: { type: mongoose.Schema.Types.Mixed, default: {} },
    first_seen:          { type: Number },
    last_seen:           { type: Number },
    updated_at:          { type: Number },
  },
  { versionKey: false }
);

const detectionSchema = new mongoose.Schema(
  {
    session_id:     { type: String, required: true, index: true },
    type:           { type: String, required: true },
    severity:       { type: String, required: true },
    title:          { type: String, required: true },
    description:    { type: String, default: '' },
    details:        { type: mongoose.Schema.Types.Mixed, default: {} },
    affected_steps: { type: [Number], default: [] },
    detected_at:    { type: Number, required: true },
  },
  { versionKey: false }
);

// ─── Models ────────────────────────────────────────────────────────────────────

const Event     = mongoose.model('Event',     eventSchema);
const Session   = mongoose.model('Session',   sessionSchema);
const Detection = mongoose.model('Detection', detectionSchema);

// ─── Helper: lean plain object ─────────────────────────────────────────────────

function plain(doc) {
  if (!doc) return null;
  const obj = doc.toObject ? doc.toObject() : doc;
  // Expose _id as string id for convenience
  obj.id = obj._id?.toString();
  return obj;
}


async function insertEvent(event) {
  try {
    await Event.create(event);
    return true;
  } catch (err) {
    if (err.code === 11000) return false; // duplicate key
    throw err;
  }
}


async function insertEventBatch(events) {
  const results = [];
  for (const event of events) {
    results.push(await insertEvent(event));
  }
  return results;
}


async function getSessionEvents(sessionId) {
  const docs = await Event.find({ session_id: sessionId })
    .sort({ step: 1, timestamp: 1 })
    .lean();
  return docs.map(plain);
}


async function upsertSession(data) {
  const {
    session_id,
    total_steps,
    success_count,
    failure_count,
    action_distribution,
    first_seen,
    last_seen,
    updated_at,
  } = data;

  await Session.findOneAndUpdate(
    { session_id },
    {
      $set: {
        total_steps,
        success_count,
        failure_count,
        action_distribution,
        updated_at,
      },
      // Only set first_seen when document is first created
      $setOnInsert: { first_seen },
    },
    { upsert: true, new: true }
  );

  // Update last_seen separately using $max to preserve the maximum
  await Session.updateOne(
    { session_id },
    { $max: { last_seen }, $min: { first_seen } }
  );
}


async function updateSessionStatus(data) {
  await Session.updateOne(
    { session_id: data.session_id },
    { $set: { status: data.status, updated_at: data.updated_at } }
  );
}


async function getSession(sessionId) {
  const doc = await Session.findOne({ session_id: sessionId }).lean();
  return plain(doc);
}


async function getAllSessions() {
  const docs = await Session.find({}).sort({ last_seen: -1 }).lean();
  return docs.map(plain);
}


async function insertDetection(data) {
  await Detection.create(data);
}


async function getSessionDetections(sessionId) {
  const docs = await Detection.find({ session_id: sessionId })
    .sort({ detected_at: -1 })
    .lean();
  return docs.map(plain);
}


async function clearSessionDetections(sessionId) {
  await Detection.deleteMany({ session_id: sessionId });
}


module.exports = {
  connectDB,
  Event,
  Session,
  Detection,
  insertEvent,
  insertEventBatch,
  getSessionEvents,
  upsertSession,
  updateSessionStatus,
  getSession,
  getAllSessions,
  insertDetection,
  getSessionDetections,
  clearSessionDetections,
};
