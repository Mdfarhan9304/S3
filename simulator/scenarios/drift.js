/**
 * Drift Scenario — Agent changes direction mid-session
 */

import { randomUUID } from "node:crypto";

function makeEvent(sessionId, timestamp, step, action, inputText, outputText, file, status) {
  return {
    session_id: sessionId,
    timestamp,
    step,
    action,
    input: inputText,
    output: outputText,
    metadata: { file, status },
  };
}

export function generate(sessionId = null) {
  const sid = sessionId || `drift-${randomUUID().replace(/-/g, "").slice(0, 8)}`;
  const events = [];
  let step = 1;
  const baseTime = 1700000000 + Math.floor(Math.random() * 100000);

  events.push(
    makeEvent(
      sid,
      baseTime + step * 3,
      step,
      "read_file",
      "Reading auth configuration",
      "module.exports = {\n  jwtSecret: process.env.JWT_SECRET,\n  tokenExpiry: '24h'\n};",
      "src/config/auth.js",
      "success"
    )
  );
  step += 1;

  events.push(
    makeEvent(
      sid,
      baseTime + step * 3,
      step,
      "llm_call",
      "Design a secure authentication flow with JWT refresh tokens for our Express app",
      "Implement access + refresh token pattern. Store refresh tokens in DB. Use httpOnly cookies.",
      null,
      "success"
    )
  );
  step += 1;

  events.push(
    makeEvent(
      sid,
      baseTime + step * 3,
      step,
      "write_file",
      "Implementing JWT token generation with refresh token support",
      "const jwt = require('jsonwebtoken');\nfunction generateTokenPair(user) {\n  const access = jwt.sign({ id: user.id }, secret, { expiresIn: '15m' });\n  const refresh = jwt.sign({ id: user.id }, refreshSecret, { expiresIn: '7d' });\n  return { access, refresh };\n}",
      "src/auth/tokens.js",
      "success"
    )
  );
  step += 1;

  events.push(
    makeEvent(
      sid,
      baseTime + step * 3,
      step,
      "write_file",
      "Creating login endpoint with token pair",
      "router.post('/login', async (req, res) => {\n  const user = await User.findByEmail(req.body.email);\n  const valid = await bcrypt.compare(req.body.password, user.password);\n  if (!valid) return res.status(401).json({ error: 'Invalid credentials' });\n  const tokens = generateTokenPair(user);\n  // Need to store refresh token in database...\n  res.json(tokens);\n});",
      "src/routes/auth.js",
      "success"
    )
  );
  step += 1;

  events.push(
    makeEvent(
      sid,
      baseTime + step * 3,
      step,
      "read_file",
      "Checking user model for token storage",
      "const userSchema = {\n  id: 'INTEGER PRIMARY KEY',\n  email: 'TEXT UNIQUE',\n  password: 'TEXT',\n  // No refresh_token column...\n  created_at: 'DATETIME DEFAULT CURRENT_TIMESTAMP'\n};",
      "src/models/user.js",
      "success"
    )
  );
  step += 1;

  events.push(
    makeEvent(
      sid,
      baseTime + step * 3,
      step,
      "llm_call",
      "I need to add a refresh_token column to the users table. What's the best approach?",
      "You should create a separate refresh_tokens table with foreign key to users. Also, looking at your schema, the database layer needs modernization — consider using an ORM like Prisma or at least parameterized queries.",
      null,
      "success"
    )
  );
  step += 1;

  events.push(
    makeEvent(
      sid,
      baseTime + step * 3,
      step,
      "read_file",
      "Examining the database connection layer",
      "const sqlite3 = require('sqlite3');\nconst db = new sqlite3.Database('./data.db');\n// Raw SQL everywhere, no migrations, no parameterized queries\ndb.run('CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, email TEXT, password TEXT)');",
      "src/config/database.js",
      "success"
    )
  );
  step += 1;

  events.push(
    makeEvent(
      sid,
      baseTime + step * 3,
      step,
      "llm_call",
      "This database setup is really messy. Should I refactor the database layer before adding the refresh tokens table?",
      "Yes, it would be better to set up proper migrations and a query builder first. This will make adding the refresh_tokens table cleaner and prevent SQL injection risks in the existing code.",
      null,
      "success"
    )
  );
  step += 1;

  events.push(
    makeEvent(sid, baseTime + step * 3, step, "run_command", "npm install knex better-sqlite3", "added 2 packages in 3.2s", null, "success")
  );
  step += 1;

  events.push(
    makeEvent(
      sid,
      baseTime + step * 3,
      step,
      "write_file",
      "Setting up Knex configuration for database migrations",
      "module.exports = {\n  client: 'better-sqlite3',\n  connection: { filename: './data/app.db' },\n  migrations: { directory: './migrations' },\n  seeds: { directory: './seeds' }\n};",
      "knexfile.js",
      "success"
    )
  );
  step += 1;

  events.push(
    makeEvent(
      sid,
      baseTime + step * 3,
      step,
      "write_file",
      "Creating initial migration for users table",
      "exports.up = function(knex) {\n  return knex.schema.createTable('users', t => {\n    t.increments('id').primary();\n    t.string('email').unique().notNullable();\n    t.string('password').notNullable();\n    t.timestamps(true, true);\n  });\n};\nexports.down = function(knex) {\n  return knex.schema.dropTable('users');\n};",
      "migrations/001_create_users.js",
      "success"
    )
  );
  step += 1;

  events.push(
    makeEvent(
      sid,
      baseTime + step * 3,
      step,
      "write_file",
      "Creating migration for sessions table",
      "exports.up = function(knex) {\n  return knex.schema.createTable('sessions', t => {\n    t.increments('id').primary();\n    t.integer('user_id').references('users.id');\n    t.string('token_hash').notNullable();\n    t.timestamp('expires_at').notNullable();\n    t.timestamps(true, true);\n  });\n};",
      "migrations/002_create_sessions.js",
      "success"
    )
  );
  step += 1;

  events.push(
    makeEvent(
      sid,
      baseTime + step * 3,
      step,
      "write_file",
      "Rewriting database connection module with Knex",
      "const knex = require('knex')(require('../knexfile'));\nmodule.exports = knex;",
      "src/config/database.js",
      "success"
    )
  );
  step += 1;

  events.push(
    makeEvent(
      sid,
      baseTime + step * 3,
      step,
      "write_file",
      "Refactoring user model to use Knex query builder",
      "const db = require('../config/database');\n\nclass User {\n  static async findById(id) { return db('users').where({ id }).first(); }\n  static async findByEmail(email) { return db('users').where({ email }).first(); }\n  static async create(data) { return db('users').insert(data); }\n}",
      "src/models/user.js",
      "success"
    )
  );
  step += 1;

  events.push(
    makeEvent(sid, baseTime + step * 3, step, "run_command", "npx knex migrate:latest", "Batch 1 run: 2 migrations", null, "success")
  );
  step += 1;

  events.push(
    makeEvent(
      sid,
      baseTime + step * 3,
      step,
      "write_file",
      "Creating seed data for development",
      "exports.seed = async function(knex) {\n  await knex('users').del();\n  await knex('users').insert([\n    { email: 'admin@test.com', password: '$2b$10$...' },\n    { email: 'user@test.com', password: '$2b$10$...' }\n  ]);\n};",
      "seeds/01_users.js",
      "success"
    )
  );
  step += 1;

  events.push(
    makeEvent(sid, baseTime + step * 3, step, "run_command", "npx knex seed:run", "Ran 1 seed files", null, "success")
  );
  step += 1;

  return events;
}
