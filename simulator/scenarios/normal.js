
import { randomUUID } from "node:crypto";

const FILES = [
  "src/auth/login.js",
  "src/auth/register.js",
  "src/auth/middleware.js",
  "src/models/user.js",
  "src/routes/api.js",
  "src/config/database.js",
  "tests/auth.test.js",
  "package.json",
  "README.md",
];

const LLM_PROMPTS = [
  "Analyze the requirements for user authentication module",
  "Generate a plan for implementing JWT-based auth",
  "Review the login function for security issues",
  "Suggest improvements for the error handling in register.js",
  "Generate test cases for the auth middleware",
];

const COMMANDS = [
  "npm test",
  "npm run lint",
  "node src/server.js",
  "npm install jsonwebtoken bcrypt",
  "git add -A && git commit -m 'feat: add auth module'",
];

function choice(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function sample(arr, n) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
}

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
  const sid = sessionId || `normal-${randomUUID().replace(/-/g, "").slice(0, 8)}`;
  const events = [];
  let step = 1;
  const baseTime = 1700000000 + Math.floor(Math.random() * 100000);

  events.push(
    makeEvent(
      sid,
      baseTime + step * 2,
      step,
      "read_file",
      "Reading requirements",
      "# Auth Module Requirements\n- JWT tokens\n- Password hashing\n- Session management",
      "docs/requirements.md",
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
      LLM_PROMPTS[0],
      "Based on the requirements, we need to:\n1. Set up JWT token generation\n2. Implement bcrypt password hashing\n3. Create middleware for route protection",
      null,
      "success"
    )
  );
  step += 1;

  for (const f of sample(FILES.slice(0, 6), 3)) {
    events.push(
      makeEvent(
        sid,
        baseTime + step * 2,
        step,
        "read_file",
        `Examining ${f}`,
        `// Existing code in ${f}\nmodule.exports = {};`,
        f,
        "success"
      )
    );
    step += 1;
  }

  events.push(
    makeEvent(
      sid,
      baseTime + step * 2,
      step,
      "llm_call",
      LLM_PROMPTS[1],
      "Implementation plan:\n1. Create user model with password hashing\n2. Implement login/register routes\n3. Add JWT middleware\n4. Write tests",
      null,
      "success"
    )
  );
  step += 1;

  const implFiles = ["src/models/user.js", "src/auth/login.js", "src/auth/register.js", "src/auth/middleware.js"];
  for (const f of implFiles) {
    events.push(
      makeEvent(
        sid,
        baseTime + step * 2,
        step,
        "write_file",
        `Implementing ${f}`,
        `// Implementation written to ${f}\nconst jwt = require('jsonwebtoken');\n// ... ${Math.floor(Math.random() * 151) + 50} lines of code`,
        f,
        "success"
      )
    );
    step += 1;
  }

  events.push(
    makeEvent(
      sid,
      baseTime + step * 2,
      step,
      "run_command",
      "npm test",
      "FAIL tests/auth.test.js\n  ✕ should hash password correctly\n  ✓ should generate JWT token\n\n1 test failed",
      null,
      "failure"
    )
  );
  step += 1;

  events.push(
    makeEvent(
      sid,
      baseTime + step * 2,
      step,
      "llm_call",
      LLM_PROMPTS[3],
      "The issue is in the bcrypt salt rounds configuration. Change from 5 to 10 for proper hashing.",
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
      "write_file",
      "Fixing password hashing",
      "const SALT_ROUNDS = 10;\nconst hash = await bcrypt.hash(password, SALT_ROUNDS);",
      "src/models/user.js",
      "success"
    )
  );
  step += 1;

  events.push(
    makeEvent(
      sid,
      baseTime + step * 2,
      step,
      "run_command",
      "npm test",
      "PASS tests/auth.test.js\n  ✓ should hash password correctly\n  ✓ should generate JWT token\n  ✓ should validate middleware\n\n3 tests passed",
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
      "run_command",
      "npm run lint",
      "✨ No lint errors found",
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
      "write_file",
      "Updating README",
      "# Auth Module\n\n## Setup\nnpm install\n\n## Usage\nSee docs/requirements.md",
      "README.md",
      "success"
    )
  );
  step += 1;

  events.push(
    makeEvent(
      sid,
      baseTime + step * 2,
      step,
      "run_command",
      COMMANDS[4],
      "feat: add auth module\n 6 files changed, 342 insertions(+)",
      null,
      "success"
    )
  );
  step += 1;

  const extra = Math.floor(Math.random() * 4) + 1;
  for (let i = 0; i < extra; i++) {
    const f = choice(FILES);
    events.push(
      makeEvent(
        sid,
        baseTime + step * 2,
        step,
        choice(["read_file", "write_file"]),
        `Final review of ${f}`,
        `// Content of ${f}`,
        f,
        "success"
      )
    );
    step += 1;
  }

  return events;
}
