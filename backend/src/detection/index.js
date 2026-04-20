/**
 * Detection Orchestrator
 *
 * Coordinates all detection modules and updates session state.
 * Runs after each event ingestion in real-time.
 */

const { getSessionEvents, upsertSession, updateSessionStatus, clearSessionDetections, insertDetection } = require('../db');
const { detectLoops } = require('./loop');
const { detectDrift } = require('./drift');
const { detectFailures } = require('./failure');

/**
 * Compute per-session metrics from events
 */
function computeMetrics(events) {
  const totalSteps = events.length;
  let successCount = 0;
  let failureCount = 0;
  const actionDist = {};

  for (const event of events) {
    if (event.status === 'success') successCount++;
    else if (event.status === 'failure') failureCount++;

    actionDist[event.action] = (actionDist[event.action] || 0) + 1;
  }

  return {
    totalSteps,
    successCount,
    failureCount,
    actionDistribution: actionDist,
    firstSeen: events.length > 0 ? events[0].timestamp : Date.now(),
    lastSeen: events.length > 0 ? events[events.length - 1].timestamp : Date.now(),
  };
}

/**
 * Determine overall session status based on detections
 * Priority: looping > failing > drifting > healthy
 *
 * Looping takes precedence over failing because failures within
 * a loop are symptoms of the loop behavior, not independent issues.
 * If only failures (no loops), it's a genuine failure scenario.
 */
function determineStatus(detections) {
  const hasAny = (type) => detections.some(d => d.type === type);

  if (hasAny('loop')) return 'looping';
  if (hasAny('failure')) return 'failing';
  if (hasAny('drift')) return 'drifting';
  return 'healthy';
}

const pendingSessions = new Set();
const processingSessions = new Set();

/**
 * Queue a session for detection processing.
 * Guarantees that only one processSession is running per session ID at a time.
 */
function processSessionData(sessionId) {
  if (processingSessions.has(sessionId)) {
    // Already processing. Mark it as pending so it gets processed again after current completes
    pendingSessions.add(sessionId);
    return;
  }

  // Not currently processing, start immediately
  executeSessionProcessing(sessionId);
}

/**
 * Internal executor that locks the session, processes it, and then checks if it needs to re-run.
 */
async function executeSessionProcessing(sessionId) {
  // Obtain lock
  processingSessions.add(sessionId);
  pendingSessions.delete(sessionId);

  try {
    await processSession(sessionId);
  } catch (err) {
    console.error(`Detection error for session ${sessionId}:`, err.message);
  } finally {
    // Release lock
    processingSessions.delete(sessionId);

    // If more events arrived while we were processing, process again
    if (pendingSessions.has(sessionId)) {
      setTimeout(() => executeSessionProcessing(sessionId), 0);
    }
  }
}

/**
 * Process a session: compute metrics, run detections, update DB
 */
async function processSession(sessionId) {
  const events = await getSessionEvents(sessionId);
  if (events.length === 0) return;

  const metrics = computeMetrics(events);


  await upsertSession({
    session_id: sessionId,
    total_steps: metrics.totalSteps,
    success_count: metrics.successCount,
    failure_count: metrics.failureCount,
    action_distribution: metrics.actionDistribution,
    first_seen: metrics.firstSeen,
    last_seen: metrics.lastSeen,
    updated_at: Date.now(),
  });


  const allDetections = [
    ...detectLoops(events),
    ...detectDrift(events),
    ...detectFailures(events),
  ];


  await clearSessionDetections(sessionId);

  for (const detection of allDetections) {
    await insertDetection({
      session_id: sessionId,
      type: detection.type,
      severity: detection.severity,
      title: detection.title,
      description: detection.description,
      details: detection.details,
      affected_steps: detection.affected_steps,
      detected_at: Date.now(),
    });
  }

  // 5. Update session status
  const status = determineStatus(allDetections);
  await updateSessionStatus({
    session_id: sessionId,
    status,
    updated_at: Date.now(),
  });

  return { metrics, detections: allDetections, status };
}

module.exports = { processSessionData, processSession, computeMetrics, determineStatus };
