/**
 * Drift Detection — Simplified Top Intent
 *
 * Checks if the primary action/file behavior in the first half
 * of the session completely changes in the second half.
 */

function detectDrift(events) {
  if (events.length < 6) return [];

  const mid = Math.floor(events.length / 2);
  const firstHalf = events.slice(0, mid);
  const secondHalf = events.slice(mid);

  const getIntent = (arr) => {
    const actions = {};
    const files = {};

    arr.forEach(e => {
      actions[e.action] = (actions[e.action] || 0) + 1;

      
      if (e.file) {
        files[e.file] = (files[e.file] || 0) + 1;
      }
    });

    const topAction = Object.keys(actions).sort((a,b) => actions[b] - actions[a])[0] || 'none';
    const topFile = Object.keys(files).sort((a,b) => files[b] - files[a])[0] || 'none';

    return `${topAction}-${topFile}`;
  };

  const intent1 = getIntent(firstHalf);
  const intent2 = getIntent(secondHalf);

  const drifted = intent1 !== intent2;

  if (drifted) {
    return [{
      type: 'drift',
      severity: 'high',
      title: 'Intent Drift Detected',
      description: `The agent's primary focus changed. First half was focused on [${intent1}], but the second half shifted to [${intent2}].`,
      details: {
        first_half_intent: intent1,
        second_half_intent: intent2,
        shift_step: events[mid].step
      },
      affected_steps: events.slice(mid).map(e => e.step)
    }];
  }

  return [];
}

module.exports = { detectDrift };
