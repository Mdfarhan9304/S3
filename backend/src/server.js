require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { connectDB } = require('./db');
const eventsRouter = require('./routes/events');
const sessionsRouter = require('./routes/sessions');

const app = express();
const PORT = process.env.PORT || 3001;

// ─── Middleware ──────────────────────────────────────────────────────

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Request logging
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    console.log(`${req.method} ${req.path} ${res.statusCode} ${ms}ms`);
  });
  next();
});

// ─── Routes ─────────────────────────────────────────────────────────

app.use('/events', eventsRouter);
app.use('/api/sessions', sessionsRouter);

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: Date.now() });
});

// ─── Start ──────────────────────────────────────────────────────────

async function start() {
  await connectDB();

  app.listen(PORT, () => {
    console.log(`🔍 Agent Monitor API running on http://localhost:${PORT}`);
    console.log(`   POST /events         — Ingest events`);
    console.log(`   GET  /api/sessions   — List sessions`);
    console.log(`   GET  /api/sessions/:id — Session detail`);
    console.log(`   GET  /health         — Health check`);
  });
}

start().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
