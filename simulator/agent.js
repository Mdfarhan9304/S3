

import { parseArgs } from "node:util";
import { randomUUID } from "node:crypto";
import { generate as genNormal } from "./scenarios/normal.js";
import { generate as genLoop } from "./scenarios/loop.js";
import { generate as genDrift } from "./scenarios/drift.js";
import { generate as genFailure } from "./scenarios/failure.js";

const SCENARIOS = {
  normal: genNormal,
  loop: genLoop,
  drift: genDrift,
  failure: genFailure,
};

const SCENARIO_CHOICES = ["normal", "loop", "drift", "failure", "all", "chaos"];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function simulateOutOfOrder(events) {
  const copy = [...events];
  const swaps = Math.max(1, Math.floor(copy.length / 5));
  for (let s = 0; s < swaps; s++) {
    const i = Math.floor(Math.random() * (copy.length - 1));
    [copy[i], copy[i + 1]] = [copy[i + 1], copy[i]];
  }
  return copy;
}

function simulateDuplicates(events) {
  const copy = [...events];
  const dupes = Math.max(1, Math.floor(copy.length / 10));
  for (let d = 0; d < dupes; d++) {
    const idx = Math.floor(Math.random() * copy.length);
    copy.splice(idx + 1, 0, structuredClone(copy[idx]));
  }
  return copy;
}

function simulateMissingFields(events) {
  return events.map((e) => {
    const ev = structuredClone(e);
    if (Math.random() < 0.1) delete ev.output;
    if (Math.random() < 0.05) {
      ev.metadata = { ...ev.metadata };
      delete ev.metadata.file;
    }
    return ev;
  });
}

function shuffleInPlace(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

async function sendEvents(events, baseUrl, delayMs, batchSize) {
  const endpoint = `${baseUrl.replace(/\/$/, "")}/events`;
  const total = events.length;
  let sent = 0;
  let errors = 0;

  for (let i = 0; i < total; i += batchSize) {
    const batch = events.slice(i, i + batchSize);
    const payload = batch.length > 1 ? batch : batch[0];

    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 10_000);
      const resp = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(t);

      if (resp.status === 200 || resp.status === 201) {
        const result = await resp.json();
        const accepted = result.accepted ?? 0;
        const dupes = result.duplicates ?? 0;
        sent += accepted;
        if (dupes > 0) console.log(`  ⚠  ${dupes} duplicate(s) ignored`);
      } else {
        errors += 1;
        const text = await resp.text();
        console.log(`  ✗  HTTP ${resp.status}: ${text.slice(0, 100)}`);
      }
    } catch (err) {
      errors += 1;
      console.log(`  ✗  Connection error: ${err.message}`);
    }

    const progress = Math.min(((i + batchSize) / total) * 100, 100);
    process.stdout.write(
      `\r  📤 Sending events: ${progress.toFixed(0)}% (${Math.min(i + batchSize, total)}/${total})`
    );

    if (delayMs > 0 && i + batchSize < total) await sleep(delayMs);
  }

  console.log();
  return { sent, errors };
}

async function runScenario(name, url, delayMs, batchSize, sessionId, addNoise) {
  console.log(`\n${"=".repeat(60)}`);
  console.log(`🤖 Running scenario: ${name.toUpperCase()}`);
  console.log(`${"=".repeat(60)}`);

  const generator = SCENARIOS[name];
  let events = generator(sessionId);
  const sid = events[0]?.session_id ?? "unknown";

  console.log(`  Session ID: ${sid}`);
  console.log(`  Events generated: ${events.length}`);

  if (addNoise) {
    events = simulateOutOfOrder(events);
    events = simulateDuplicates(events);
    events = simulateMissingFields(events);
    console.log(`  Events after noise: ${events.length} (includes duplicates + out-of-order)`);
  }

  const { sent, errors } = await sendEvents(events, url, delayMs, batchSize);
  console.log(`  ✓ Sent: ${sent} | ✗ Errors: ${errors}`);
  console.log(`  📊 View at: http://localhost:3000/session/${sid}`);
  return sid;
}

async function runChaos(url, delayMs, batchSize) {
  console.log(`\n${"=".repeat(60)}`);
  console.log("🌪  Running CHAOS mode: Interleaved multi-session");
  console.log(`${"=".repeat(60)}`);

  const allEvents = [];
  const sessionIds = [];

  for (const name of Object.keys(SCENARIOS)) {
    const gen = SCENARIOS[name];
    const sid = `chaos-${name}-${randomUUID().replace(/-/g, "").slice(0, 6)}`;
    const events = gen(sid);
    allEvents.push(...events);
    sessionIds.push(sid);
    console.log(`  Generated ${events.length} events for ${name} (session: ${sid})`);
  }

  shuffleInPlace(allEvents);
  let withDupes = simulateDuplicates(allEvents);
  console.log(`  Total events (interleaved + noise): ${withDupes.length}`);

  const { sent, errors } = await sendEvents(withDupes, url, delayMs, batchSize);
  console.log(`  ✓ Sent: ${sent} | ✗ Errors: ${errors}`);
  for (const sid of sessionIds) {
    console.log(`  📊 View: http://localhost:3000/session/${sid}`);
  }
}

async function checkHealth(url) {
  try {
    const resp = await fetch(`${url.replace(/\/$/, "")}/health`, {
      signal: AbortSignal.timeout(5000),
    });
    if (resp.status === 200) {
      console.log(`✓ Backend is healthy at ${url}`);
      return true;
    }
    console.log(`⚠  Backend returned ${resp.status}`);
    return false;
  } catch {
    console.log(`✗ Cannot reach backend at ${url}`);
    console.log("  Make sure the backend is running: cd backend && npm start");
    process.exit(1);
  }
}

async function main() {
  const { values } = parseArgs({
    options: {
      scenario: { type: "string" },
      sessions: { type: "string", default: "1" },
      url: { type: "string", default: "http://localhost:3001" },
      delay: { type: "string", default: "100" },
      "batch-size": { type: "string", default: "1" },
      "no-noise": { type: "boolean", default: false },
    },
  });

  const scenario = values.scenario;
  if (!scenario) {
    console.error("Error: --scenario is required");
    console.error(`Choices: ${SCENARIO_CHOICES.join(", ")}`);
    process.exit(1);
  }
  if (!SCENARIO_CHOICES.includes(scenario)) {
    console.error(`Error: invalid scenario "${scenario}"`);
    console.error(`Choices: ${SCENARIO_CHOICES.join(", ")}`);
    process.exit(1);
  }

  const url = values.url;
  const delayMs = parseInt(values.delay, 10);
  const batchSize = parseInt(values["batch-size"], 10);
  const sessions = Math.max(1, parseInt(values.sessions, 10));
  const addNoise = !values["no-noise"];

  if (Number.isNaN(delayMs) || Number.isNaN(batchSize) || Number.isNaN(sessions)) {
    console.error("Error: --delay, --batch-size, and --sessions must be numbers");
    process.exit(1);
  }

  await checkHealth(url);

  if (scenario === "all") {
    for (const name of Object.keys(SCENARIOS)) {
      await runScenario(name, url, delayMs, batchSize, null, addNoise);
    }
  } else if (scenario === "chaos") {
    await runChaos(url, delayMs, batchSize);
  } else if (sessions > 1) {
    console.log(`\n🔀 Running ${sessions} concurrent '${scenario}' sessions`);
    await Promise.all(
      Array.from({ length: sessions }, () => {
        const sid = `${scenario}-${randomUUID().replace(/-/g, "").slice(0, 8)}`;
        return runScenario(scenario, url, delayMs, batchSize, sid, addNoise);
      })
    );
  } else {
    await runScenario(scenario, url, delayMs, batchSize, null, addNoise);
  }

  console.log(`\n${"=".repeat(60)}`);
  console.log("✅ Simulation complete!");
  console.log("   Dashboard: http://localhost:3000");
  console.log(`${"=".repeat(60)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
