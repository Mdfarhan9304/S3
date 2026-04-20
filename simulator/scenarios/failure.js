/**
 * Failure Scenario — Repeated failures, retries, and escalating errors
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
  const sid = sessionId || `fail-${randomUUID().replace(/-/g, "").slice(0, 8)}`;
  const events = [];
  let step = 1;
  const baseTime = 1700000000 + Math.floor(Math.random() * 100000);

  events.push(
    makeEvent(
      sid,
      baseTime + step * 2,
      step,
      "read_file",
      "Reading the build configuration",
      "module.exports = {\n  entry: './src/index.js',\n  output: { path: './dist' }\n};",
      "webpack.config.js",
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
      "Adding TypeScript loader configuration",
      "module.exports = {\n  module: { rules: [{ test: /\\.tsx?$/, use: 'ts-loader' }] }\n};",
      "webpack.config.js",
      "success"
    )
  );
  step += 1;

  const buildErrors = [
    "ERROR in ./src/index.ts\nModule build failed: Error: TypeScript compilation failed\n  TS2307: Cannot find module '@/components/App'\n  at line 3",
    "ERROR in ./src/index.ts\nModule build failed: Error: TypeScript compilation failed\n  TS2307: Cannot find module '@/components/App'\n  Attempted resolution: ./src/components/App.ts, ./src/components/App.tsx\n  at line 3",
    "ERROR in ./src/index.ts\nModule not found: Error: Can't resolve '@/components/App' in '/app/src'\n  Field 'main' in /app/src/components/App/package.json is not valid",
    "ERROR in ./src/components/App.tsx\nSyntax Error: Unexpected token '<' at line 15\n  Module parse failed due to missing babel-loader for JSX",
    "ERROR in ./src/components/App.tsx\nTS2786: 'Header' cannot be used as a JSX component.\n  Its return type 'Element | undefined' is not a valid JSX element.\n  at line 22",
  ];

  const fixAttempts = [
    ["Updating tsconfig paths", "tsconfig.json", '{\n  "compilerOptions": {\n    "paths": { "@/*": ["./src/*"] }\n  }\n}'],
    ["Adding path aliases to webpack", "webpack.config.js", "resolve: { alias: { '@': path.resolve(__dirname, 'src') } }"],
    ["Installing missing type definitions", null, "npm install --save-dev @types/react @types/react-dom"],
    ["Updating babel configuration", ".babelrc", '{ "presets": ["@babel/preset-react", "@babel/preset-typescript"] }'],
    ["Fixing component return types", "src/components/App.tsx", "export function App(): JSX.Element {\n  return <div>...</div>;\n}"],
  ];

  for (let i = 0; i < 5; i++) {
    events.push(
      makeEvent(sid, baseTime + step * 2, step, "run_command", "npm run build", buildErrors[i], null, "failure")
    );
    step += 1;

    events.push(
      makeEvent(
        sid,
        baseTime + step * 2,
        step,
        "llm_call",
        `Build is failing with: ${buildErrors[i].slice(0, 80)}... How do I fix this?`,
        `Try ${fixAttempts[i][0].toLowerCase()}. This should resolve the module resolution issue.`,
        null,
        "success"
      )
    );
    step += 1;

    if (fixAttempts[i][1]) {
      events.push(
        makeEvent(sid, baseTime + step * 2, step, "write_file", fixAttempts[i][0], fixAttempts[i][2], fixAttempts[i][1], "success")
      );
    } else {
      const ok = Math.random() > 0.3;
      events.push(
        makeEvent(
          sid,
          baseTime + step * 2,
          step,
          "run_command",
          fixAttempts[i][2],
          ok ? "added 5 packages in 2.1s" : "npm ERR! ERESOLVE unable to resolve dependency tree",
          null,
          ok ? "success" : "failure"
        )
      );
    }
    step += 1;
  }

  events.push(
    makeEvent(
      sid,
      baseTime + step * 2,
      step,
      "run_command",
      "npm run build",
      "Compiled successfully.\nAssets: main.js (245 KB)",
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
      "npm test",
      "PASS src/__tests__/utils.test.ts\nTest Suites: 1 passed\nTests: 3 passed",
      null,
      "success"
    )
  );
  step += 1;

  const deployErrors = [
    "Error: EACCES: permission denied, open '/var/www/app/dist/main.js'",
    "Error: EACCES: permission denied, mkdir '/var/www/app/dist'",
    "Error: connect ECONNREFUSED 10.0.1.50:22\n  SSH connection to deploy server failed",
    "Error: ETIMEDOUT - Connection to deploy server timed out after 30000ms",
    "Error: Remote host identification has changed. SSH key verification failed.",
    "Error: ECONNRESET - Connection reset by peer during file transfer",
  ];

  for (let i = 0; i < 6; i++) {
    events.push(
      makeEvent(
        sid,
        baseTime + step * 2,
        step,
        "run_command",
        i < 2 ? "npm run deploy" : "ssh deploy@prod 'cd /var/www/app && git pull && npm run build'",
        deployErrors[i],
        null,
        "failure"
      )
    );
    step += 1;

    if (i < 5) {
      events.push(
        makeEvent(
          sid,
          baseTime + step * 2 + 0.5,
          step,
          "llm_call",
          `Deploy failing with: ${deployErrors[i].slice(0, 60)}... Should I retry or try a different approach?`,
          i < 3 ? "Let me try again" : "The connection seems unstable. Try checking the server status first.",
          null,
          "success"
        )
      );
      step += 1;
    }
  }

  return events;
}
