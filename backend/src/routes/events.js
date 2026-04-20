const express = require('express');
const router = express.Router();
const { validateEventMiddleware } = require('../middleware/validation');
const { insertEventBatch } = require('../db');
const { processSessionData } = require('../detection');


router.post('/', validateEventMiddleware, async (req, res) => {
  try {
    const events = req.normalizedEvents;
    const errors = req.validationErrors;

    if (events.length === 0 && errors.length > 0) {
      return res.status(400).json({ error: 'No valid events', validationErrors: errors });
    }

    const results = await insertEventBatch(events);
    const inserted = results.filter(Boolean).length;
    const duplicates = results.filter(r => !r).length;

 
    const sessionIds = [...new Set(events.map(e => e.session_id))];

   
    for (const sessionId of sessionIds) {
      processSessionData(sessionId); 
    }

    res.status(201).json({
      accepted: inserted,
      duplicates,
      validationErrors: errors.length > 0 ? errors : undefined,
      sessions: sessionIds,
    });
  } catch (err) {
    console.error('Event ingestion error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
