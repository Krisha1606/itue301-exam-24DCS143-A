# SwiftParcel Courier Booking & Tracking System

ITUE301 Set A practical examination project built incrementally with React, Vite, React Router, and plain CSS in `/frontend`.

---

## Task 1 Summary (Frontend Foundations)

- Scaffolded a Vite + React (JavaScript) application in `frontend/` with `react-router-dom`.
- Implemented `AuthContext` (`{ customer, token, role }`, `login()`, `logout()`), `NavBar`, `ProtectedRoute`, and presentational `ParcelCard`.
- Configured routes for `/` (`LoginPage`), `/book` (`BookParcelPage`), `/my-parcels` (`MyParcelsPage`), and lazy-loaded `/agent` (`AgentPanel`).

---

## Task 2: API Consumption, Lazy Loading & Measured Performance

### 1. Environment Variable & Setup (`VITE_API_URL`)

- All API calls read the base URL from `import.meta.env.VITE_API_URL` via `frontend/src/utils/api.js` (defaulting to `http://localhost:5000/api/v1` if unset).
- `frontend/.env.example` documents the expected configuration:
  ```env
  VITE_API_URL=http://localhost:5000/api/v1
  ```
- `frontend/.env` is used for local development and is ignored by Git in `frontend/.gitignore` so local settings and secrets are never committed.
- **Important:** Vite loads `.env` files at startup. After changing `frontend/.env`, you must stop and restart the Vite dev server (`npm run dev`) for the new value to take effect.

### 2. My Parcels (`GET /parcels/my`) & Error Handling

- `MyParcelsPage.jsx` uses `useEffect()` to request `GET ${VITE_API_URL}/parcels/my` with the header `Authorization: Bearer <token>` from `AuthContext`.
- Maintains `parcels`, `loading`, and `error` state:
  - Shows a loading indicator while fetching and always sets `loading` to `false` in a `finally` block.
  - Uses an `AbortController` and a cancellation flag in `useEffect` cleanup so obsolete requests do not update state after unmount or re-run.
  - On request failure, displays: `Unable to load your parcels. Please try again.`
  - On `401 Unauthorized`, calls `logout()` and redirects to `/`.

### 3. Client-Side Status Filter

- `MyParcelsPage.jsx` includes a controlled status dropdown (`All` / `all`, `booked`, `in-transit`, `out-for-delivery`, `delivered`, `cancelled`).
- The complete fetched array stays in `parcels` state, and the visible list is derived during render with `.filter()`. Changing the filter does **not** trigger a new API request.
- Every filtered parcel is rendered with `ParcelCard` using a stable React `key` (`parcel._id || parcel.id || parcel.trackingId`).

### 4. Parcel Cancellation (`PATCH /parcels/:id/cancel`)

- `ParcelCard` remains strictly presentational and invokes `onCancel` only when `status === 'booked'`.
- `MyParcelsPage.jsx` sends `PATCH ${VITE_API_URL}/parcels/:id/cancel` using the parcel's database `_id` (falling back to `id`) and the Bearer token.
- On success, only the matching parcel in `parcels` state is updated using the parcel data returned by the server, preserving all other parcels and their order without re-fetching the entire list.
- On `401 Unauthorized`, calls `logout()` and redirects to `/`; on other failures, displays an error message.

### 5. Book Parcel (`POST /parcels`)

- `BookParcelPage.jsx` submits `originHub`, `destinationCity`, `weightKg`, and `serviceType` to `POST ${VITE_API_URL}/parcels` with `Authorization: Bearer <token>`.
- Live estimated charge continues to be derived during render (`Math.round(50 + 20 * weightKg)` for Standard; `Math.round((50 + 20 * weightKg) * 1.5)` for Express) and is not sent as an authoritative price—the backend computes the final charge in Task 3.
- Prevents duplicate submissions with a `submitting` state that disables the submit button while a request is in flight.
- Displays the server-returned `trackingId` only when the API responds with success and a valid tracking ID.
- Handles `401 Unauthorized` by calling `logout()` and redirecting to `/`.
- **Origin Hub Note:** `originHub` is currently a plain text input. Once Task 3 provides a hubs endpoint (e.g., `GET /hubs`), this field can be updated to fetch and select real hub records without inventing database hub IDs.

### 6. Lazy Loading (`AgentPanel`)

- In `frontend/src/App.jsx`, `AgentPanel` is imported with `React.lazy(() => import('./pages/AgentPanel'))` and wrapped in `<Suspense>` with the fallback `Loading agent tools…`.
- `ProtectedRoute` protects `/agent` (`requiredRole="agent"`): unauthenticated users redirect to `/`, and logged-in non-agent users redirect to `/my-parcels` before `AgentPanel` is rendered.

### 7. Production Build & Performance Evidence

**Available build measurements (`npm run build` with `vite build`):**
- `dist/index.html`: `0.49 kB` (`gzip: 0.32 kB`)
- `dist/assets/index-BHJodKJe.css`: `6.15 kB` (`gzip: 1.75 kB`)
- `dist/assets/AgentPanel-C3tin7s5.js` (lazy-loaded agent chunk): `1.69 kB` (`gzip: 0.65 kB`)
- `dist/assets/index-12s1-zTO.js` (main JavaScript bundle): `275.06 kB` (`gzip: 86.81 kB`)

**Notes on missing baseline & browser evidence:**
- **No pre-lazy-loading baseline exists:** `React.lazy()` was introduced from Task 1 onward, so no comparable pre-lazy-loading production build measurement exists in this repository. To measure a genuine bundle-size reduction, a temporary pre-lazy-loading build (importing `AgentPanel` statically) would need to be compared against the lazy-loaded build.
- **Live browser DevTools evidence not yet captured:** No browser screenshots or live Network waterfall recordings have been captured in this environment.

### 8. Checks Dependent on Task 3 (Backend API)

The following end-to-end checks require a running Express + MongoDB backend (Task 3) and cannot be completed in Task 2 alone:
- Real customer/agent authentication and JWT issuance (`POST /auth/login`)
- Fetching real parcels from `GET /parcels/my` and verifying live `401` expiry redirects
- Creating a parcel via `POST /parcels` and verifying server-calculated charges and returned `trackingId`
- Cancelling a `booked` parcel via `PATCH /parcels/:id/cancel` and verifying database persistence
- Live Slow 3G Network tab verification against authenticated `/my-parcels` and `/agent` flows (unless tested using a temporary local preview session on `LoginPage`)

---

## Task 3: Express REST API, Middleware Pipeline & JWT Authentication

### 1. Backend Setup & MongoDB Connection

1. Install backend dependencies:
   ```powershell
   Set-Location "D:\ITUE301\itue301-exam-24DCS143-A\backend"
   npm install
   ```
2. **MongoDB setup (local or Atlas):**
   - **Local MongoDB:** Ensure MongoDB Community Server is installed and running on `mongodb://127.0.0.1:27017`.
   - **MongoDB Atlas:** Create a cluster in Atlas, create a database user, allow your IP address, and copy the `mongodb+srv://...` connection string.
3. **Configure `backend/.env`:**
   Copy `backend/.env.example` to `backend/.env` (never commit `backend/.env`; it is ignored by `.gitignore`):
   ```env
   PORT=5000
   MONGO_URI=mongodb://127.0.0.1:27017/swiftparcel
   JWT_SECRET=replace_with_a_long_random_secret
   ```
4. **Seed initial hubs (idempotent):**
   ```powershell
   Set-Location "D:\ITUE301\itue301-exam-24DCS143-A\backend"
   npm run seed
   ```
5. **Start the backend:**
   ```powershell
   Set-Location "D:\ITUE301\itue301-exam-24DCS143-A\backend"
   npm start
   ```
   *(Or `node server.js`.)*
6. **Start the frontend (in a separate terminal):**
   ```powershell
   Set-Location "D:\ITUE301\itue301-exam-24DCS143-A\frontend"
   npm run dev
   ```

### 2. Required API Endpoints (8 Core Endpoints)

| Method | Endpoint | Access Level | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Public | Register a new user (always forces `role: "customer"`) |
| `POST` | `/api/v1/auth/login` | Public | Verify password with bcrypt and issue a 1-hour JWT |
| `GET` | `/api/v1/hubs` | Public | List all courier hubs from MongoDB |
| `PATCH` | `/api/v1/hubs/:id` | Agent only | Toggle a hub's `isOperational` status |
| `POST` | `/api/v1/parcels` | Customer only | Validate input, verify hub, compute charge, create parcel |
| `GET` | `/api/v1/parcels/my` | Customer only | List authenticated customer's parcels (newest first) |
| `PATCH` | `/api/v1/parcels/:id/cancel` | Parcel owner only | Cancel a parcel only if its current status is `booked` |
| `PATCH` | `/api/v1/parcels/:id/status` | Agent only | Advance parcel status one step forward (`booked` → `in-transit` → `out-for-delivery` → `delivered`) |

*(Plus `GET /api/v1/health` for server health checks.)*

### 3. Richardson Maturity Model Level

- **Level Reached:** **Level 2 (HTTP Verbs & Status Codes with Resource URIs)**
- **Justification:** The API models domain resources using distinct URIs (`/api/v1/hubs`, `/api/v1/parcels/my`, `/api/v1/parcels/:id/cancel`) and pairs them with proper HTTP methods (`GET`, `POST`, `PATCH`) and standard response status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`). It does not implement hypermedia controls (HATEOAS) required for Level 3.

### 4. Creating an Agent Account Safely

Public registration (`POST /api/v1/auth/register`) intentionally ignores any client-supplied `role` and always saves `"customer"`. To create an agent account for testing:
1. Register normally via `POST /api/v1/auth/register`.
2. Promote that user directly in MongoDB using `mongosh` or MongoDB Compass:
   ```javascript
   use swiftparcel
   db.Customer.updateOne(
     { email: "agent@example.com" },
     { $set: { role: "agent" } }
   )
   ```
3. Log in via `POST /api/v1/auth/login` to receive a JWT with `role: "agent"`.

### 5. Example Postman / Thunder Client Requests

1. **Register (`POST http://localhost:5000/api/v1/auth/register`)**
   - Body (JSON): `{ "name": "Aarav Patel", "email": "aarav@example.com", "password": "Password123!", "phone": "9876543210" }`
2. **Login (`POST http://localhost:5000/api/v1/auth/login`)**
   - Body (JSON): `{ "email": "aarav@example.com", "password": "Password123!" }`
3. **List Hubs (`GET http://localhost:5000/api/v1/hubs`)**
   - Headers: none required.
4. **Book Parcel (`POST http://localhost:5000/api/v1/parcels`)**
   - Headers: `Authorization: Bearer <customer_token>`
   - Body (JSON): `{ "originHubId": "<hub_object_id>", "destinationCity": "Surat", "weightKg": 2.5, "serviceType": "express" }`
5. **My Parcels (`GET http://localhost:5000/api/v1/parcels/my`)**
   - Headers: `Authorization: Bearer <customer_token>`
6. **Cancel Parcel (`PATCH http://localhost:5000/api/v1/parcels/<parcel_id>/cancel`)**
   - Headers: `Authorization: Bearer <customer_token>`
7. **Update Parcel Status (`PATCH http://localhost:5000/api/v1/parcels/<parcel_id>/status`)**
   - Headers: `Authorization: Bearer <agent_token>`
   - Body (JSON): `{ "status": "in-transit" }`
8. **Toggle Hub Operational Status (`PATCH http://localhost:5000/api/v1/hubs/<hub_id>`)**
   - Headers: `Authorization: Bearer <agent_token>`

### 6. Frontend Compatibility Fixes Made in Task 3

- Updated `frontend/src/pages/BookParcelPage.jsx` to load hubs from `GET /api/v1/hubs` and submit `originHubId` (instead of free-text `originHub`) to match the `Parcel` Mongoose schema.
- Connected `frontend/src/pages/LoginPage.jsx` to `POST /api/v1/auth/login` so real JWT tokens and user data populate `AuthContext`.

### 7. Task 3 Verification Status

- **Verified automatically:** Backend syntax (`node --check`), frontend `oxlint` (`0 errors, 1 pre-existing warning`), frontend `vite build`, MongoDB hub seeding (`4` hubs), and an automated 19-step HTTP verification script covering health check, 404, registration/duplicate 409, login/401, role guards (403), `validateParcel` (400), server-side pricing, `GET /parcels/my`, owner cancellation, agent status transitions, and hub toggling.
- **Still requires manual verification:** Interactive browser UI testing (`npm run dev` with live login, booking, and parcel filtering in Chrome/Edge) and manual Postman/Thunder Client inspection if desired for screenshots.

---

## Task 4: MongoDB + Mongoose Schema Design, Validation and Business Rules

### 1. MongoDB Connection (`MONGO_URI`)

- `backend/server.js` loads environment variables using `dotenv` and connects with `mongoose.connect(process.env.MONGO_URI)`.
- If `MONGO_URI` or `JWT_SECRET` is missing, or if the MongoDB connection fails, the server logs a clear error and exits cleanly instead of starting.

### 2. Mongoose Schemas & Constraints

All three schemas enable `{ timestamps: true }` (`createdAt`, `updatedAt`) and preserve explicit singular MongoDB collection names (`Customer`, `Hub`, `Parcel`):

- **Customer (`backend/models/Customer.js`, collection `Customer`):**
  - `name` (String, required)
  - `email` (String, required, unique, lowercase)
  - `password` (String, required, `select: false`, hashed via `bcrypt` pre-save hook, stripped by `toJSON` transform)
  - `phone` (String)
  - `role` (enum: `customer`, `agent`, `admin`; default `customer`; public registration always assigns `customer`)
- **Hub (`backend/models/Hub.js`, collection `Hub`):**
  - `name` (String, required)
  - `city` (String, required)
  - `pincode` (String, required, validated by `/^\d{6}$/`)
  - `isOperational` (Boolean, default `true`)
- **Parcel (`backend/models/Parcel.js`, collection `Parcel`):**
  - `trackingId` (String, required, unique)
  - `customerId` (`ObjectId` ref `Customer`, required)
  - `originHubId` (`ObjectId` ref `Hub`, required)
  - `destinationCity` (String, required)
  - `weightKg` (Number, required, min `0.1`, max `30`)
  - `serviceType` (enum: `standard`, `express`; default `standard`)
  - `charge` (Number, required, min `0`)
  - `status` (enum: `booked`, `in-transit`, `out-for-delivery`, `delivered`, `cancelled`; default `booked`)
  - **Compound Index:** `{ customerId: 1, createdAt: -1 }` to optimize customer parcel history queries sorted newest first.

### 3. Hub Seeding (`backend/seed.js`)

Run the idempotent seed script from `backend/`:
```powershell
Set-Location "D:\ITUE301\itue301-exam-24DCS143-A\backend"
npm run seed
```
Using `$setOnInsert` with `upsert: true`, it seeds 5 hubs (`4` operational, `1` non-operational: `Bhavnagar Maintenance Hub`) without creating duplicates when run multiple times and without deleting existing customer or parcel records.

### 4. Parcel Business Rules

- **Origin Hub Check (`POST /api/v1/parcels`):** After `validateParcel` checks request fields in memory, the route queries `Hub.findById(originHubId)`. If the hub does not exist or `hub.isOperational` is `false`, it rejects the request with HTTP `400` and does not save a parcel.
- **Server-Side Charge Formula:** Client-supplied `charge` is ignored. The server computes:
  - Standard: `Math.round(50 + 20 * weightKg)`
  - Express: `Math.round((50 + 20 * weightKg) * 1.5)`
- **Tracking ID Generation:** Generated via `SP${Date.now()}${crypto.randomInt(1000, 10000)}`, backed by the unique database index with automatic collision retry (up to 3 attempts) before delegating to the global error handler.
- **Customer History (`GET /api/v1/parcels/my`):** Authenticated with JWT (`req.user.id`), sorted newest first (`{ createdAt: -1 }`), and populated with `.populate('originHubId', 'name city')`. `ParcelCard` safely displays the populated hub name and city.
- **Cancellation (`PATCH /api/v1/parcels/:id/cancel`):** Requires authentication, verifies ownership (`parcel.customerId.toString() === req.user.id`, otherwise `403`), and allows cancellation (`400` otherwise) only when `status === 'booked'`.
- **Forward-Only Agent Status Updates (`PATCH /api/v1/parcels/:id/status`):** Enforces `const FLOW = ['booked', 'in-transit', 'out-for-delivery', 'delivered']`. Only `newIndex === currentIndex + 1` is permitted; backward transitions, skipped steps, invalid values, `cancelled`, and transitions past `delivered` return `400`.

### 5. Database Error Mappings (`backend/middleware/errorHandler.js`)

- **Mongoose `ValidationError` → HTTP `400`:** Returns `{ success: false, message: "Validation failed", errors: [...] }`.
- **MongoDB Duplicate Key (`11000`) → HTTP `409`:** Returns a safe conflict message (e.g., `"Email already registered."`).
- **Mongoose `CastError` → HTTP `400`:** Returns `"Invalid resource ID format."` without leaking raw database details or stack traces.

**Genuine Error Responses Observed During Testing:**
- Non-operational origin hub (`POST /api/v1/parcels` → `400`):
  ```json
  { "success": false, "message": "Selected origin hub is currently not operational." }
  ```
- Invalid ObjectId (`PATCH /api/v1/parcels/invalid-object-id/cancel` → `400`):
  ```json
  { "success": false, "message": "Invalid resource ID format." }
  ```
- Schema `ValidationError` via `errorHandler` (`400`):
  ```json
  { "success": false, "message": "Validation failed", "errors": ["Hub name is required", "City is required", "Pincode must contain exactly 6 digits"] }
  ```

### 6. Task 4 Verification Results

- **Passed (automated against local MongoDB `127.0.0.1:27017`):**
  - `npm run seed` run twice consecutively confirmed `5` hubs (`4` operational, `1` non-operational) with zero duplicates.
  - All 20 automated checks in `verify_task4.js` passed against an isolated test Express server (`PORT=5055`) and live MongoDB, cleaning up all test users and parcels afterwards: connection, schema `timestamps`, `Parcel` compound index, hub counts, `400` on missing/inactive hub, server charge calculations, ignored client charge, `201` + `SP...` tracking ID, isolated sorted populated history, `403`/`200`/`400` cancellation checks, forward-only `FLOW` transitions, `400` `CastError`, `409` duplicate email, `400` `ValidationError` with `errors` array, and `401` unauthenticated check.
  - Backend syntax (`node --check`), frontend `oxlint` (`0` errors, `1` pre-existing Task 1 warning in `AuthContext.jsx`), and frontend `vite build` all passed.
- **Unverified / Manual checks remaining:**
  - Interactive browser UI click-through with the populated `Origin Hub` field on `ParcelCard`.
  - Note: An older `node` process (PID `6304`) was already listening on port `5000` prior to Task 4; restart that backend terminal to load the Task 4 route and error-handler updates on port `5000`.

---

## Task 5: Caching, Event-Driven Processing & Scaling Analysis

### 1. In-Memory Hub Caching (`node-cache`)

- **Configuration (`backend/config/cache.js`):** Exports a single shared `NodeCache` instance configured with `stdTTL: 60` (`HUBS_CACHE_TTL = 60`) and cache key `HUBS_CACHE_KEY = 'hubs:all'`.
- **`GET /api/v1/hubs` (`backend/routes/hubRoutes.js`):**
  - Checks `cache.get('hubs:all') !== undefined` (so even an empty `[]` array is treated as a valid cached hit).
  - **Cache HIT:** Sets `X-Cache: HIT` and returns `{ success: true, hubs: cachedHubs }` without querying MongoDB.
  - **Cache MISS:** Queries MongoDB (`Hub.find().sort({ name: 1 }).lean()`), stores the result under `'hubs:all'` with a 60-second TTL, sets `X-Cache: MISS`, and returns `{ success: true, hubs }`.
- **Invalidation (`PATCH /api/v1/hubs/:id`):** Preserves `authGuard` and `authorize('agent')`. Only after `await hub.save()` succeeds does it call `cache.del('hubs:all')`, so the next `GET /api/v1/hubs` returns `X-Cache: MISS` with fresh MongoDB data.

### 2. Postman Response-Time Evidence *(Pending Manual Capture)*

Postman is a desktop client outside this automated environment, so live Postman measurements are **pending**.

**Manual Steps in Postman to Capture 3 MISS & 3 HIT Measurements:**
1. Restart the backend (`npm start` in `backend/`) so the cache starts empty, and sign in as an agent via `POST http://localhost:5000/api/v1/auth/login` to copy an agent JWT.
2. Send `GET http://localhost:5000/api/v1/hubs` (Request 1 — expect `X-Cache: MISS`).
3. Immediately repeat `GET http://localhost:5000/api/v1/hubs` three times (Requests 2, 3, 4 — expect `X-Cache: HIT`).
4. Send `PATCH http://localhost:5000/api/v1/hubs/<hub_id>` with `Authorization: Bearer <agent_token>` to toggle `isOperational` and invalidate `'hubs:all'`.
5. Send `GET http://localhost:5000/api/v1/hubs` (Request 5 — expect `X-Cache: MISS` and updated hub data).
6. Immediately repeat `GET http://localhost:5000/api/v1/hubs` (Request 6 — expect `X-Cache: HIT`).
7. Wait 60+ seconds (or repeat step 4) and send one more `GET http://localhost:5000/api/v1/hubs` to obtain the third `MISS` if measuring 3 `MISS` + 3 `HIT` separately, then compute the averages below.

**Postman Request Log (Pending):**

| Request # | Expected Cache Result | Actual `X-Cache` Header | Response Time (ms) | Notes |
| :--- | :--- | :--- | :--- | :--- |
| 1 | MISS | Pending | Pending | Initial request with empty cache |
| 2 | HIT | Pending | Pending | Immediate repeat |
| 3 | HIT | Pending | Pending | Immediate repeat |
| 4 | HIT | Pending | Pending | Immediate repeat |
| 5 | MISS | Pending | Pending | After agent `PATCH /api/v1/hubs/:id` invalidation |
| 6 | HIT | Pending | Pending | Immediate repeat after invalidation MISS |

**Postman Summary Table (Pending):**

| Metric | Measurement 1 (ms) | Measurement 2 (ms) | Measurement 3 (ms) | Average (ms) |
| :--- | :--- | :--- | :--- | :--- |
| **MISS** | Pending | Pending | Pending | Pending |
| **HIT** | Pending | Pending | Pending | Pending |

*Interpretation:* Pending actual Postman measurements.

### 3. Asynchronous Parcel Notification (`EventEmitter`)

- **Shared Event Emitter (`backend/events/parcelEvents.js`):** Defines `class ParcelEvents extends EventEmitter {}` and exports a single shared `parcelEvents` instance.
- **Notification Listener (`backend/listeners/notificationListener.js`):** Imports `parcelEvents` and registers the `parcel-booked` listener once (`listenerCount === 0` guard). When triggered with `{ trackingId, destinationCity, customerEmail }`, it logs `[NOTIFY] start <ISO>`, waits ~2 seconds (`setTimeout`), and logs `[NOTIFY] done <ISO>`. All errors are caught inside `try / catch` so listener failures never crash the server.
- **Registration & Emission:** `backend/server.js` requires `notificationListener` once at startup. In `POST /api/v1/parcels`, after the parcel saves, it queries only `Customer.findById(req.user.id).select('email').lean()`, emits `parcel-booked` inside a `try / catch`, and returns HTTP `201` immediately without awaiting the 2-second simulation.

**Sanitized Console-Log Evidence (Captured via HTTP `POST /api/v1/parcels`):**
```text
[NOTIFY] start 2026-12-08T08:50:18.614Z trackingId=SP17967198186074802
POST /api/v1/parcels 201 13 ms
[NOTIFY] done 2026-12-08T08:50:20.624Z trackingId=SP17967198186074802
```
*(Client received HTTP `201` in `16 ms`, and `requestLogger` recorded `POST /api/v1/parcels 201 13 ms` ~2 seconds before `[NOTIFY] done` completed `2010 ms` after start.)*

### 4. Scaling Analysis: Three Backend Instances

1. Each of the 3 backend instances has its own in-memory `node-cache`, so cache entries and invalidations are not shared; when one instance updates a hub, the other two can serve stale hub data until their TTL expires.
2. Each process also has its own `EventEmitter`, meaning `parcel-booked` events emitted in one instance are invisible to listeners running in the other instances.
3. Replace process-local `node-cache` with a shared external cache such as **Redis** (keeping TTL and centralized key invalidation on hub updates).
4. Replace the in-process `EventEmitter` for cross-instance background notifications with a durable message broker or queue such as **RabbitMQ** or **Redis Streams**.
5. This follows **stateless service design**: backend instances hold no critical process-local state or background work, allowing safe horizontal scaling behind a load balancer.

### 5. Task 5 Verification Status

- **Passed (automated against local MongoDB `127.0.0.1:27017` on `PORT=5056`):**
  - Cache unit & HTTP sequence: empty array `[]` caching works; `GET /api/v1/hubs` returned `MISS (4ms)` → `HIT (2ms)` → `HIT (1ms)` → `HIT (2ms)` → agent `PATCH` invalidation → `MISS (3ms)` with updated hub → `HIT (2ms)`; unauthenticated (`401`) and customer (`403`) `PATCH` rejected; real 61-second wait confirmed 60s TTL expiry (`X-Cache: MISS`).
  - Event unit & HTTP tests: shared `ParcelEvents` instance, single listener registration (`listenerCount === 1`), invalid payload error caught without crash, failed `400` booking emitted `0` events, valid `POST /api/v1/parcels` returned HTTP `201` in `16 ms` while `[NOTIFY] done` logged `2010 ms` after `[NOTIFY] start`.
  - Backend `node --check`, frontend `oxlint` (`0` errors, `1` pre-existing Task 1 warning in `AuthContext.jsx`), and frontend `vite build` all passed.
- **Pending manual evidence:** Live Postman 3-MISS / 3-HIT response-time measurements and averages in Section 2 above.
