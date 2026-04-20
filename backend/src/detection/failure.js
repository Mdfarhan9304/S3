
const CONSECUTIVE_WARNING = 3;
const CONSECUTIVE_CRITICAL = 5;
const RATE_WINDOW = 10;
const RATE_THRESHOLD = 0.6; 
const RETRY_THRESHOLD = 3;

/**
 * Detect consecutive failure streaks
 */
function detectConsecutiveFailures(events) {
  const detections = [];
  let streak = 0;
  let streakStart = -1;

  for (let i = 0; i < events.length; i++) {
    if (events[i].status === 'failure') {
      if (streak === 0) streakStart = i;
      streak++;
    } else {
      if (streak >= CONSECUTIVE_WARNING) {
        const affectedSteps = events.slice(streakStart, streakStart + streak).map(e => e.step);
        const severity = streak >= CONSECUTIVE_CRITICAL ? 'critical' : 'warning';

        detections.push({
          type: 'failure',
          severity,
          title: `${streak} Consecutive Failures`,
          description: `${streak} consecutive failures detected from step ${events[streakStart].step} to ${events[streakStart + streak - 1].step}. Actions: ${events.slice(streakStart, streakStart + streak).map(e => e.action).join(', ')}.`,
          details: {
            subtype: 'consecutive',
            streak_length: streak,
            start_step: events[streakStart].step,
            end_step: events[streakStart + streak - 1].step,
            actions: events.slice(streakStart, streakStart + streak).map(e => e.action),
          },
          affected_steps: affectedSteps,
        });
      }
      streak = 0;
    }
  }

  // Check if the session ends with a failure streak
  if (streak >= CONSECUTIVE_WARNING) {
    const affectedSteps = events.slice(streakStart, streakStart + streak).map(e => e.step);
    const severity = streak >= CONSECUTIVE_CRITICAL ? 'critical' : 'warning';

    detections.push({
      type: 'failure',
      severity,
      title: `${streak} Consecutive Failures (ongoing)`,
      description: `Session has ${streak} consecutive failures and counting, starting at step ${events[streakStart].step}. The agent may be stuck.`,
      details: {
        subtype: 'consecutive_ongoing',
        streak_length: streak,
        start_step: events[streakStart].step,
        actions: events.slice(streakStart, streakStart + streak).map(e => e.action),
      },
      affected_steps: affectedSteps,
    });
  }

  return detections;
}

/**
 * Detect abnormal failure rate over a rolling window
 */
function detectHighFailureRate(events) {
  if (events.length < RATE_WINDOW) return [];

  const detections = [];
  const totalFailures = events.filter(e => e.status === 'failure').length;
  const overallRate = totalFailures / events.length;

  if (overallRate >= RATE_THRESHOLD && events.length >= RATE_WINDOW) {
    detections.push({
      type: 'failure',
      severity: overallRate >= 0.8 ? 'critical' : 'high',
      title: `High Failure Rate: ${(overallRate * 100).toFixed(0)}%`,
      description: `${totalFailures} out of ${events.length} events failed (${(overallRate * 100).toFixed(1)}%). This exceeds the ${RATE_THRESHOLD * 100}% threshold.`,
      details: {
        subtype: 'high_rate',
        failure_count: totalFailures,
        total_events: events.length,
        failure_rate: overallRate,
        threshold: RATE_THRESHOLD,
      },
      affected_steps: events.filter(e => e.status === 'failure').map(e => e.step),
    });
  }

  return detections;
}

/**
 * Detect retry storms: same action retried repeatedly after failures
 */
function detectRetryStorms(events) {
  const detections = [];

  // Group consecutive failures by action + normalized input
  const retryGroups = {};

  for (let i = 0; i < events.length; i++) {
    if (events[i].status === 'failure') {
      const key = `${events[i].action}|${(events[i].file || '').toLowerCase()}|${events[i].input.substring(0, 50).toLowerCase()}`;
      if (!retryGroups[key]) {
        retryGroups[key] = [];
      }
      retryGroups[key].push(i);
    }
  }

  for (const [key, indices] of Object.entries(retryGroups)) {
    if (indices.length >= RETRY_THRESHOLD) {
      const affectedSteps = indices.map(i => events[i].step);
      const firstEvent = events[indices[0]];

      detections.push({
        type: 'failure',
        severity: indices.length >= 5 ? 'critical' : 'warning',
        title: `Retry Storm: ${firstEvent.action} retried ${indices.length} times`,
        description: `The action "${firstEvent.action}" on "${firstEvent.file || firstEvent.input.substring(0, 30)}" failed and was retried ${indices.length} times.`,
        details: {
          subtype: 'retry_storm',
          action: firstEvent.action,
          target: firstEvent.file || firstEvent.input.substring(0, 50),
          retry_count: indices.length,
          steps: affectedSteps,
        },
        affected_steps: affectedSteps,
      });
    }
  }

  return detections;
}

/**
 * Run all failure detection algorithms
 */
function detectFailures(events) {
  return [
    ...detectConsecutiveFailures(events),
    ...detectHighFailureRate(events),
    ...detectRetryStorms(events),
  ];
}

module.exports = { detectFailures, detectConsecutiveFailures, detectHighFailureRate, detectRetryStorms };
