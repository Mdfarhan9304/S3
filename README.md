# 🔍 AI Agent Monitor

A robust monitoring system built to ingest noisy, unpredictable event streams from AI agents, process the data, and automatically detect behavioral issues like infinite loops, intent drift, and retry storms.

## 🏗 Architecture Overview

The system is built as a fully decoupled service using **Node.js, Express, and MongoDB**:

```mermaid
flowchart TD
    A[Agent Events / Simulator] --> B[POST /events]
    B --> C[Validation Middleware]
    C --> D[MongoDB Event Insert]
    D --> E[Per-Session Async Queue<br/>processSessionData(session_id)]
    E --> F[Load Sorted Session Timeline]
    F --> G[Loop Detection]
    F --> H[Drift Detection]
    F --> I[Failure Detection]
    G --> J[Persist Detections]
    H --> J
    I --> J
    J --> K[Update Session Metrics + Status]
    K --> L[GET /api/sessions and /api/sessions/:id]
```

1. **Ingestion Layer (API)**
   - Exposes a high-throughput `POST /events` endpoint.
   - Designed to never block the client. Ingestion strictly validates data, writes to MongoDB, and returns an immediate `201` response.
2. **Asynchronous Processing Queue**
   - After ingestion, unique `session_id`s are pushed into an in-memory lock/queue system (`src/detection/index.js`).
   - Ensures deep detection logic runs asynchronously and scales without bogging down the ingestion API.
3. **Detection Engine**
   - Pure, synchronous math/logic functions that load a session's history and scan for anomalies. Runs independent modules: `loop.js`, `drift.js`, and `failure.js`.
4. **Storage Layer (MongoDB)**
   - Acts as the ground truth. Selected for its ability to handle unstructured metadata, dynamic JSON payloads, and native compound unique indexes for deduplication.

---

## 💾 Design Decisions & Trade-offs

### 1. Data Storage: MongoDB vs In-Memory / SQLite
- **Why MongoDB?** Agent outputs are unpredictable. Agents might output small JSONs, massive raw text, or varied metadata schemas. Mongoose handles unstructured properties (like the `action_distribution` map) beautifully.
- **Deduplication:** We rely heavily on MongoDB's unique compound index (`session_id, timestamp, step, action`) to natively reject duplicate event submissions without expensive application-level locking.
- **Trade-off:** MongoDB introduces external infrastructure overhead compared to SQLite, but the ability to cluster and natively support heavy writes makes it necessary for "High-Frequency Bursts".

### 2. Processing Strategy: Async Queue vs Real-time Blocking vs Batch job
- **Why Async Queue?** 
  If an agent bursts 100 events in 1 second, running detection synchronously for every event would overload Node's event loop.
  By decoupling, the API responds instantly. The queue ensures that a session's history is processed asynchronously. Furthermore, a lock mechanism guarantees we don’t run 5 redundant detection cycles simultaneously for the exact same session.
- **Trade-off:** The frontend might take ~50ms longer to see "Looping" status than if it were fully synchronous, but system stability under load is guaranteed.

---

## 🛡 Handling Edge Cases

| Edge Case | How we handle it |
| :--- | :--- |
| **Duplicate step numbers** | Ignored natively if identical (MongoDB Unique Index). If variables/timestamps differ, the system processes them as separate valid steps linearly. |
| **Same event sent multiple times**| Silently rejected by `insertEvent` catching MongoDB's `11000` Duplicate Key error, allowing batch processing to continue unhindered. |
| **Missing/Bad metadata** | Strict type-checking in `middleware/validation.js` guarantees `event.file` and `event.status` fall back gracefully to `null` and `'unknown'`, avoiding runtime `Cannot read property` crashes. |
| **Late / Out-of-order events** | Database read queries append `.sort({ step: 1, timestamp: 1 })`. When a late event triggers the async queue, the detection engine simply re-runs against a perfectly sorted timeline. |
| **Very fast bursts** | Fully handled by the Async Session Queue. The API handles ingestion instantly; the background process aggregates the burst and runs detection once the burst settles. |
| **Mixed session streams** | The batch ingest maps through all incoming events, isolating unique `session_id` sets, and spawns parallel asynchronous processing threads for each session independently. |

---

## 🧠 Detection Logic & Thresholds

The detection engine uses lightweight heuristics that prioritize predictable behavior and low runtime cost.

### 1. Loop Detection
*Algorithm: Sliding 2-step pattern matching*
- **Logic:** Inputs are normalized (numbers replaced) and each event is represented as `action + normalized input + file`. The engine compares adjacent 2-step windows (`A,B` vs next `A,B`) to find repeated sequences.
- **Thresholds & Reasoning:** 
  - A loop is flagged when the same 2-step pattern matches at least 2 times (`repeatCount >= 2`).
  - Severity is based on repetition count: warning/high/critical for increasing repetition volume.

### 2. Drift Detection
*Algorithm: Top-intent half comparison*
- **Logic:** The session is split into first and second halves. For each half, the engine derives a primary intent from the most frequent action and file. Drift is flagged if the top intent changes between halves.
- **Thresholds & Reasoning:** 
  - Requires at least 6 events to evaluate drift.
  - Drift severity is emitted as `high` when first-half and second-half intents differ.

### 3. Failure Detection
*Algorithm: Pattern scanning*
- **Logic / Thresholds:** 
  - **Consecutive**: Flags if an agent fails 3 times in a row (Warning) or 5 times (Critical).
  - **Overall Rate**: Flags if overall failure rate is `>= 60%` on sessions with at least 10 events.
  - **Retry Storms**: Groups failures by `action + file + normalized input prefix`; flags groups retried `>= 3` times.

---

## 🚀 Setup & Installation

### Requirements
- Node.js (v18+)
- MongoDB (Running locally on `127.0.0.1:27017`)

### Backend Setup
```bash
cd backend
npm install
npm run dev
```
The backend requires `MONGO_URI` in `backend/.env` (for example: `mongodb://127.0.0.1:27017/agent_monitor`).

### Available Endpoints
- `POST /events` - Ingest an event payload or array of events.
- `GET /api/sessions` - List all sessions and top-level health statuses.
- `GET /api/sessions/:id` - Fetch chronological event timeline and exact detection details per session.
- `GET /health` - Basic backend health check.
