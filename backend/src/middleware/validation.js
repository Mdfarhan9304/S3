

const VALID_ACTIONS = ['read_file', 'write_file', 'run_command', 'llm_call'];
const VALID_STATUSES = ['success', 'failure', 'unknown'];

function normalizeEvent(raw) {
  const event = {};

  if (!raw.session_id || typeof raw.session_id !== 'string') {
    return { error: 'session_id is required and must be a string' };
  }
  event.session_id = raw.session_id.trim();
  if (raw.timestamp === undefined || raw.timestamp === null) {
    return { error: 'timestamp is required' };
  }
  event.timestamp = Number(raw.timestamp);
  if (isNaN(event.timestamp)) {
    return { error: 'timestamp must be a valid number' };
  }

  event.step = raw.step !== undefined ? Number(raw.step) : 0;
  if (isNaN(event.step)) event.step = 0;

  if (!raw.action || !VALID_ACTIONS.includes(raw.action)) {
    return { error: `action must be one of: ${VALID_ACTIONS.join(', ')}` };
  }
  event.action = raw.action;


  event.input = typeof raw.input === 'string' ? raw.input : '';

  event.output = typeof raw.output === 'string' ? raw.output : '';


  let metadata = {};
  if (raw.metadata && typeof raw.metadata === 'object' && !Array.isArray(raw.metadata)) {
    metadata = raw.metadata;
  }

  event.file = typeof metadata.file === 'string' && metadata.file.trim() !== '' ? metadata.file.trim() : null;
  event.status = VALID_STATUSES.includes(metadata.status) ? metadata.status : 'unknown';

  event.received_at = Date.now();

  return { event };
}

function validateEventMiddleware(req, res, next) {
  const body = req.body;


  if (Array.isArray(body)) {
    const events = [];
    const errors = [];
    for (let i = 0; i < body.length; i++) {
      const result = normalizeEvent(body[i]);
      if (result.error) {
        errors.push({ index: i, error: result.error });
      } else {
        events.push(result.event);
      }
    }
    req.normalizedEvents = events;
    req.validationErrors = errors;
  } else {
    const result = normalizeEvent(body);
    if (result.error) {
      return res.status(400).json({ error: result.error });
    }
    req.normalizedEvents = [result.event];
    req.validationErrors = [];
  }

  next();
}

module.exports = { validateEventMiddleware, normalizeEvent };
