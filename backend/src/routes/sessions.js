const express = require('express');
const router = express.Router();
const { getAllSessions, getSession, getSessionEvents, getSessionDetections } = require('../db');

/**
 * GET /api/sessions
 * List all sessions with status and key stats.
 */
router.get('/', async (req, res) => {
  try {
    const sessions = await getAllSessions();
    const result = sessions.map(s => ({
      session_id: s.session_id,
      status: s.status,
      total_steps: s.total_steps,
      success_count: s.success_count,
      failure_count: s.failure_count,
      success_rate: s.total_steps > 0 ? Math.round((s.success_count / s.total_steps) * 100) : 0,
      action_distribution: s.action_distribution || {},
      first_seen: s.first_seen,
      last_seen: s.last_seen,
    }));
    res.json(result);
  } catch (err) {
    console.error('Error fetching sessions:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/sessions/:id
 * Full session detail: session info + events + detections.
 */
router.get('/:id', async (req, res) => {
  try {
    const session = await getSession(req.params.id);
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    const events = await getSessionEvents(req.params.id);
    const detections = await getSessionDetections(req.params.id);

    res.json({
      session: {
        session_id: session.session_id,
        status: session.status,
        total_steps: session.total_steps,
        success_count: session.success_count,
        failure_count: session.failure_count,
        success_rate: session.total_steps > 0 ? Math.round((session.success_count / session.total_steps) * 100) : 0,
        action_distribution: session.action_distribution || {},
        first_seen: session.first_seen,
        last_seen: session.last_seen,
      },
      events: events.map(e => ({
        id: e._id,
        step: e.step,
        timestamp: e.timestamp,
        action: e.action,
        input: e.input,
        output: e.output,
        file: e.file,
        status: e.status,
      })),
      detections: detections.map(d => ({
        id: d._id,
        type: d.type,
        severity: d.severity,
        title: d.title,
        description: d.description,
        details: d.details || {},
        affected_steps: d.affected_steps || [],
        detected_at: d.detected_at,
      })),
    });
  } catch (err) {
    console.error('Error fetching session:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
