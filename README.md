# OpsPulse — Service Health, Blast-Radius & Incident Runbook Tracker

OpsPulse is a full-stack **MERN** operational tool built for engineering and SRE teams to track microservice health, transitive dependency blast radius, incident lifecycles with automatic **Mean Time to Resolution (MTTR)** computation, and executable recovery runbooks in one workspace.

---

## 1. Problem & Core Features

During production outages, engineers often jump between architecture diagrams, incident tickets, and scattered runbook docs. OpsPulse unifies these workflows:

- **Service Registry & Transitive Blast Radius:** Register services (`prod` / `staging`) with upstream dependencies. When an upstream service enters `outage` or `degraded`, OpsPulse computes transitive downstream impact via BFS and flags affected services with a **Dependency Degraded** banner while preserving their direct status.
- **Circular Dependency Prevention:** Dependency updates run DFS cycle detection (`wouldCreateCycle`) on the backend to block self-loops and transitive cycles while permitting valid diamond DAGs.
- **Incident Lifecycle & Auto-MTTR:** Open `SEV1`–`SEV4` incidents, append timestamped investigation notes, and transition across `open → investigating → mitigated → resolved`. Resolving an incident automatically computes `mttrMinutes` and recalculates service health; reopening clears stale resolution timestamps.
- **Deterministic Service Health Recomputation:** Service status (`healthy`, `degraded`, `outage`) is derived from all non-resolved incidents—resolving one `SEV1` will not prematurely mark a service `healthy` if another active incident remains open.
- **Executable Recovery Runbooks:** Attach step-by-step triage checklists with critical-step tags and one-click CLI command copying per service.
- **Live Operational Summary:** Real-time metrics strip tracking monitored services, outages/degradations, upstream-impacted services, open `SEV1`/`SEV2` incidents, and average MTTR.

---

## 2. Technologies Used & Application Architecture

| Layer | Technology |
| :--- | :--- |
| **Database** | MongoDB Atlas + Mongoose 8 |
| **Backend** | Node.js, Express 4, Zod 3 (request validation), Helmet, CORS, Morgan |
| **Frontend** | React 18, Vite 5, custom dark-mode CSS |
| **Testing** | Jest 29 + Supertest 7 |
| **AI Dev Tool** | Frigga Code0 (CodeZero AI IDE) VS Code Extension |

### Architecture Overview

```text
React 18 + Vite UI (src/pages, src/components)
        │  Centralized Fetch wrapper (src/api/client.js)
        ▼
Express REST API (/api/services, /api/incidents, /api/runbooks, /api/stats)
        │  validate.js (Zod params/query/body) -> controllers -> opsLogic.js (BFS/DFS/MTTR engine)
        │  errorHandler.js (uniform 400 / 404 / 409 / 500 JSON responses)
        ▼
MongoDB Atlas (Service, Incident, Runbook collections)
```

### Project Structure

```text
opspulse/
├── backend/
│   ├── src/
│   │   ├── config/db.js                # MongoDB connection helper
│   │   ├── controllers/                # Service, Incident, Runbook, Stats handlers
│   │   ├── middleware/                 # Zod validation & centralized error handler
│   │   ├── models/                     # Service, Incident, Runbook Mongoose schemas
│   │   ├── routes/                     # Modular Express routers
│   │   ├── utils/                      # opsLogic.js (BFS/DFS/MTTR), AppError, asyncHandler
│   │   ├── validators/schemas.js       # Zod schemas for all endpoints
│   │   ├── app.js                      # Express app (decoupled from server.js for Supertest)
│   │   ├── server.js                   # Server bootstrap & graceful shutdown
│   │   └── seed.js                     # Realistic 5-service, 4-incident, 4-runbook dataset
│   ├── tests/opsLogic.test.js          # 11 Jest + Supertest unit & validation tests
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/client.js               # Normalized API client & ApiError formatting
│   │   ├── components/                 # StatsHeader, ServiceCard, Modals, TimelineDrawer, RunbookPanel
│   │   ├── pages/                      # Dashboard, IncidentsBoard, ServiceDetail
│   │   ├── utils/format.js             # MTTR & relative timestamp formatting
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── styles.css
│   └── .env.example
└── docs/screenshots/                   # Application & Code0 screenshots
```

### REST API Endpoints

| Resource | Endpoints |
| :--- | :--- |
| **Health & Metrics** | `GET /api/health`, `GET /api/stats` |
| **Services** | `GET /api/services`, `GET /api/services/:id`, `POST /api/services`, `PATCH /api/services/:id`, `DELETE /api/services/:id` |
| **Incidents** | `GET /api/incidents`, `GET /api/incidents/:id`, `POST /api/incidents`, `PATCH /api/incidents/:id/status`, `POST /api/incidents/:id/timeline`, `DELETE /api/incidents/:id` |
| **Runbooks** | `GET /api/runbooks`, `GET /api/runbooks/:id`, `POST /api/runbooks`, `PATCH /api/runbooks/:id`, `DELETE /api/runbooks/:id` |

---

## 3. Installation & Execution Instructions

### Prerequisites
- Node.js `v18+` and npm
- A MongoDB Atlas cluster (or local MongoDB instance)

### 1. Clone the Repository

```bash
git clone [https://github.com/PranavMMohite/opspulse.git](https://github.com/PranavMMohite/opspulse.git)
cd opspulse
```

### 2. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
```

Update `backend/.env` with your MongoDB connection string:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/opspulse?retryWrites=true&w=majority
CLIENT_URL=http://localhost:5173
```

Seed the sample operational dataset and start the API server:

```bash
npm run seed
npm run dev
```

The API runs on `http://localhost:5000` (verify via `GET http://localhost:5000/api/health`).

### 3. Frontend Setup

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api/*` requests to `http://localhost:5000` automatically in development. For production builds, set `VITE_API_URL` (see `frontend/.env.example`) and run `npm run build`.

---

## 4. Screenshots

### Service Health Dashboard & Blast-Radius Warnings
![OpsPulse Dashboard](docs/screenshots/dashboard.png)

### Service Detail — Upstream Dependencies & Downstream Impact
![Service Detail](docs/screenshots/service-detail.png)

### Incident Timeline Drawer & MTTR Resolution
![Incident Timeline Drawer](docs/screenshots/incident-drawer.png)

---

## 5. Testing & Known Limitations

### Automated Test Suite

```bash
cd backend
npm test
```

The suite (`backend/tests/opsLogic.test.js`) runs **11 automated Jest + Supertest tests** covering:
- Slug normalization and MTTR duration rounding (including rejection of reversed timestamps).
- Multi-incident service status derivation (ensuring a service stays `outage` when a second `SEV1` remains open).
- Self-loop and transitive cycle detection while permitting diamond DAG dependencies.
- Transitive upstream-to-downstream blast-radius propagation.
- HTTP `400` / `404` validation and error envelope checks across malformed ObjectIds, missing fields, and invalid enums.

### Manual End-to-End Workflows Verified
- Resolving the seeded `SEV1` on `Payments-Gateway` computes MTTR and clears downstream `Dependency Degraded` warnings on `Checkout-UI` and `Analytics-Pipeline`.
- Attempting to make `Auth-API` depend on `Checkout-UI` triggers `400 CYCLIC_DEPENDENCY` and displays the error inside the modal.
- Deleting a service cascades cleanup across dependent services' `dependencies[]` arrays, incidents, and runbooks.
- Production frontend bundle verified via `npm run build`.

### Known Limitations
- **No Authentication / RBAC:** Reporter and author names are free-text inputs; a production deployment would add JWT/OAuth authentication and team-scoped permissions.
- **Action-Driven Sync:** UI state refreshes after every mutation rather than using WebSockets or Server-Sent Events for live multi-user broadcasting.
- **Session-Only Runbook Checklists:** Ticking off recovery steps inside a runbook is kept in React component state for the active triage session rather than persisted per incident run.
- **Validation-Focused API Tests:** Automated Supertest tests verify pure logic and request validation without an in-memory MongoDB server; full database persistence workflows were verified manually against MongoDB Atlas.

---

## 6. Code0 (CodeZero) Usage Experience

I used the **Code0 (CodeZero AI IDE)** VS Code extension throughout development after initializing and indexing the repository:

### Activity 1: Architecture & Dependency Mapping via `Graph`
- **Goal:** Verify clean separation between Express routes, controllers, Mongoose models, and pure graph/MTTR utilities before wiring the frontend.
- **How Code0 Helped:** Indexing the repository and opening Code0's **`Graph`** view mapped module relationships across `opsLogic.js`, controllers, models, and `frontend/src/api/client.js` visually.
- **What I Independently Verified:** Checked that `serviceController.js` and `incidentController.js` shared `recomputeServiceStatus` without circular import loops and confirmed `app.js` stayed cleanly decoupled from `server.js` for Supertest.
- **Outcome:** Maintained a clean modular MVC architecture with pure, easily testable graph and MTTR logic.

![Code0 Graph](docs/screenshots/code0-graph.png)

### Activity 2: Function-Level Review via `Functions`
- **Goal:** Inspect key backend and frontend handlers to verify consistent error handling and blast-radius recomputation across modules.
- **How Code0 Helped:** Code0's **`Functions`** view listed symbols across `opsLogic.js`, `serviceController.js`, and `incidentController.js`, allowing quick navigation between callers and helpers without manual grep searches.
- **What I Independently Verified:** Audited `computeBlastRadiusMap`, `wouldCreateCycle`, and `deriveServiceStatus` directly against edge cases (diamond DAGs, self-loops, and multiple concurrent incidents on one service) in Jest.
- **Outcome:** Confirmed zero missed callers when propagating `effectiveStatus` and `dependencyDegraded` to the React dashboard.

### Activity 3: End-to-End MTTR & Status Flow Audit in `Chat` (`asks first` mode)
- **Goal:** Trace the complete *"Resolve Incident → Compute MTTR → Re-evaluate Service Health"* flow across frontend and backend without unintended automated edits.
- **How Code0 Helped:** Used Code0's **`Chat`** panel in **`asks first`** mode to trace `TimelineDrawer.jsx` → `PATCH /api/incidents/:id/status` → `incidentController.js` → `opsLogic.js` and check for status-transition edge cases.
- **What I Independently Verified:** Tested the exact flow live in the browser and checked that resolving an incident calculates `mttrMinutes`, reopening clears stale `resolvedAt`/`mttrMinutes`, and invalid status enums are rejected with HTTP `400`.
- **Outcome:** Verified consistent state synchronization across MongoDB documents, service cards, and operational stats.

### Activity 4: Pre-Submission Commit & Hygiene Audit via `Git Tree`
- **Goal:** Inspect commit history and file-level diffs before pushing the final repository to GitHub.
- **How Code0 Helped:** Opened Code0's **`Git Tree`** view inside VS Code to review incremental commits (`backend` → `frontend` → `docs`) and working-tree changes in one place.
- **What I Independently Verified:** Confirmed `.env` credentials and `node_modules/` were excluded by `.gitignore`, `.env.example` files were present for both `backend/` and `frontend/`, and the repository built cleanly.
- **Outcome:** Clean, review-ready public repository with transparent commit history.

![Code0 Git Tree](docs/screenshots/code0-gittree.png)
