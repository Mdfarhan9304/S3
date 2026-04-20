/**
 * Loop Scenario — Repeated actions with variations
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
  const sid = sessionId || `loop-${randomUUID().replace(/-/g, "").slice(0, 8)}`;
  const events = [];
  let step = 1;
  const baseTime = 1700000000 + Math.floor(Math.random() * 100000);

  events.push(
    makeEvent(
      sid,
      baseTime + step * 2,
      step,
      "read_file",
      "Reading the component file",
      "import React from 'react';\n\nexport function Dashboard() {\n  return <div>Loading...</div>;\n}",
      "src/components/Dashboard.jsx",
      "success"
    )
  );
  step += 1;

  events.push(
    makeEvent(
      sid,
      baseTime + step * 2,
      step,
      "llm_call",
      "How should I implement the data fetching for this Dashboard component?",
      "Use useEffect with async/await pattern. Add error handling and loading states.",
      null,
      "success"
    )
  );
  step += 1;

  events.push(
    makeEvent(
      sid,
      baseTime + step * 2,
      step,
      "read_file",
      "Checking the API service",
      "export async function fetchDashboardData() {\n  return fetch('/api/dashboard');\n}",
      "src/services/api.js",
      "success"
    )
  );
  step += 1;

  const loopCount = Math.floor(Math.random() * 4) + 4;
  const errorLines = [12, 15, 18, 23, 12, 17, 14, 21];
  const errorMessages = [
    "TypeError: Cannot read property 'data' of undefined",
    "TypeError: Cannot read properties of undefined (reading 'data')",
    "TypeError: data is undefined",
    "TypeError: Cannot destructure property 'data' of undefined",
    "TypeError: Cannot read property 'items' of undefined",
  ];
  const fixApproaches = [
    "Add null check before accessing data property",
    "Add optional chaining operator to data access",
    "Initialize state with empty object instead of null",
    "Add guard clause to check if response exists",
    "Wrap data access in try-catch block",
  ];
  const codeVariations = [
    "const { data } = response;\nsetState(data.items);",
    "const data = response?.data;\nsetState(data?.items || []);",
    "if (response && response.data) {\n  setState(response.data.items);\n}",
    "const data = response?.data ?? {};\nsetState(data.items || []);",
    "try {\n  const { data } = response;\n  setState(data.items);\n} catch (e) { console.error(e); }",
  ];

  for (let i = 0; i < loopCount; i++) {
    const lineNo = errorLines[i % errorLines.length] + Math.floor(Math.random() * 5) - 2;
    const errMsg = errorMessages[i % errorMessages.length];
    const fix = fixApproaches[i % fixApproaches.length];
    const code = codeVariations[i % codeVariations.length];
    const jitter = Math.random() * 0.5;

    events.push(
      makeEvent(
        sid,
        baseTime + step * 2 + jitter,
        step,
        "read_file",
        `Re-examining Dashboard component around line ${lineNo}`,
        `// Line ${lineNo}: ${code}\n// ... surrounding code`,
        "src/components/Dashboard.jsx",
        "success"
      )
    );
    step += 1;

    events.push(
      makeEvent(
        sid,
        baseTime + step * 2 + jitter,
        step,
        "llm_call",
        `Getting error '${errMsg}' at line ${lineNo} in Dashboard.jsx. How to fix?`,
        `Solution: ${fix}. Update the component to handle the case where data might be undefined.`,
        null,
        "success"
      )
    );
    step += 1;

    events.push(
      makeEvent(
        sid,
        baseTime + step * 2 + jitter,
        step,
        "write_file",
        `Applying fix: ${fix}`,
        `// Updated Dashboard.jsx at line ${lineNo}\n${code}`,
        "src/components/Dashboard.jsx",
        "success"
      )
    );
    step += 1;

    events.push(
      makeEvent(
        sid,
        baseTime + step * 2 + jitter,
        step,
        "run_command",
        "npm test -- --testPathPattern=Dashboard",
        `FAIL src/components/Dashboard.test.jsx\n  ● Dashboard › renders data\n\n    ${errMsg}\n\n      at line ${lineNo + Math.floor(Math.random() * 4)}\n\nTests: 1 failed, ${Math.floor(Math.random() * 3) + 1} passed`,
        null,
        "failure"
      )
    );
    step += 1;
  }

  return events;
}
