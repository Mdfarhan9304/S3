/**
 * Loop Detection — Simplified Non-Naive Sliding Window
 *
 * Checks for literal repeated sequences of 2 consecutive actions.
 * Relies on input normalization (scrubbing numbers) to catch
 * variations (e.g. line numbers changing).
 */

function normalizeInput(input) {
  return input?.toLowerCase().replace(/\d+/g, 'N').trim() || '';
}

function detectLoops(events) {
  if (events.length < 4) return [];

  // Convert array of events into normalized string footprints
  const seq = events.map(e =>
    `${e.action}-${normalizeInput(e.input)}-${e.file || ''}`
  );

  let repeatCount = 0;
  let affectedSteps = new Set();
  let firstPattern = '';
  
  // Track continuous sequences
  let currentStreak = 0;
  let maxStreak = 0;

  // Sliding window of size 2
  for (let i = 0; i < seq.length - 3; i++) {
    const pattern1 = seq.slice(i, i + 2).join('|');
    const pattern2 = seq.slice(i + 2, i + 4).join('|');

    if (pattern1 === pattern2) {
      currentStreak++;
      if (currentStreak > maxStreak) {
        maxStreak = currentStreak;
      }
      
      repeatCount++;
      if (!firstPattern) firstPattern = pattern1;

      // Track the steps involved in the loop
      affectedSteps.add(events[i].step);
      affectedSteps.add(events[i + 1].step);
      affectedSteps.add(events[i + 2].step);
      affectedSteps.add(events[i + 3].step);

      // Fast forward increment to avoid overlapping sub-matches 
      // (a 3-repetition A-B-A-B-A-B should exactly trigger 2 exact pattern2 overlaps)
      i += 1; 
    } else {
      currentStreak = 0;
    }
  }

  // The condition the user requested: repeatCount >= 2
  if (repeatCount >= 2) {
    const severity = repeatCount >= 5 ? 'critical' : (repeatCount >= 3 ? 'high' : 'warning');
    return [{
      type: 'loop',
      severity,
      title: `Loop Detected: Window size 2 repeated ${repeatCount + 1} times`,
      description: `A 2-step action sequence was caught looping repeatedly.`,
      details: {
        repetitions: repeatCount + 1,
        match_count: repeatCount,
        max_streak: maxStreak,
        pattern: firstPattern.substring(0, 100)
      },
      affected_steps: Array.from(affectedSteps).sort((a, b) => a - b),
    }];
  }

  return [];
}

module.exports = { detectLoops, normalizeInput };
