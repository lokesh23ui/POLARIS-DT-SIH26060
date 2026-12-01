# POLARIS-DT Demo Login Credentials Documentation

**Project:** POLARIS-DT (`SIH26060` – Digital Platform for Efficient Remote Management of Indian Antarctic Research Stations)  
**Scope:** Seeded Demonstration & Hackathon Evaluation Accounts (`MAITRI` & `BHARATI`)

---

## 1. Seeded Demonstration Accounts

All passwords below are stored in the database exclusively as **bcrypt** hashes (`bcryptjs`, cost factor `10`) and are **never** embedded in frontend source code (`frontend/src/`).

| Role | Login ID | Demo Password | Permissions |
| :--- | :--- | :--- | :--- |
| **Viewer** *(Public Hackathon Demo — Recommended for Public Sharing)* | `judge-demo@ncpor-polaris.in` | `Polaris#Judge26!Demo` | `view` (strictly read-only across telemetry, 3D/2D Digital Twins, analytics, and architecture; blocked with HTTP `403` on all configuration, command, simulator, inventory, work order, and sync mutations) |
| **Viewer** *(Internal Standard)* | `viewer@ncpor-polaris.in` | `Polaris@2026` | `view` (read-only telemetry, digital twin, and analytics access) |
| **Logistics Manager** | `logistics@ncpor-polaris.in` | `Polaris@2026` | `view`, `acknowledge_alerts`, `manage_inventory`, `create_resupply` |
| **Station Engineer** | `engineer@ncpor-polaris.in` | `Polaris@2026` | `view`, `acknowledge_alerts`, `resolve_alerts`, `manage_work_orders`, `configure_thresholds`, `run_simulator`, `send_commands` |
| **Operations Manager** | `ops@ncpor-polaris.in` | `Polaris@2026` | `view`, `acknowledge_alerts`, `resolve_alerts`, `manage_work_orders`, `manage_inventory`, `create_resupply`, `configure_thresholds`, `run_simulator`, `send_commands`, `sync_manage` |
| **Administrator** | `admin@ncpor-polaris.in` | `Polaris@2026` | `*` (full platform administration, RBAC user directory, security audit logs, and all operational modules) |

> **Security Note:** Production secrets (`JWT_SECRET`, `DATABASE_URL`, external broker credentials) are omitted intentionally and managed solely via server-side environment variables (`backend/.env`).

---

## 2. Login URL & Account Status

- **Local Development Login URL:** `http://localhost:5173/login` (API endpoint: `POST http://localhost:4000/api/auth/login`)
- **Deployed Frontend Login URL:** `<your-netlify-site-url>/login` (configured via `VITE_API_URL`)
- **Account Status:** All 6 accounts listed above are **Active** (`isActive: true`) with `stationScope: "ALL"` (covering both `MAITRI` and `BHARATI`) as defined in [backend/prisma/seed.ts](backend/prisma/seed.ts).

---

## 3. Recommended Account for Hackathon Judges

- **For Public / Unattended Hackathon Demonstrations (Safest):**  
  Use **`judge-demo@ncpor-polaris.in`** (`Polaris#Judge26!Demo`).  
  This restricted `Viewer` account lets judges explore the Command Centre, interactive 3D/2D Digital Twins for Maitri & Bharati, Energy & Environmental charts, Asset Registry, Inventory forecasts, Analytics CSV exports, and System Architecture while strictly blocking (`HTTP 403`) any critical configuration changes, simulator fault injections, remote commands, or database mutations.

- **For Guided Live Incident Demonstrations (Fault Injection / Offline Sync / Work Orders):**  
  When an authorized team member is presenting live incident injection (e.g., `GENERATOR_FAILURE` or `OFFLINE` store-and-forward sync) or operational workflows, use **`ops@ncpor-polaris.in`** (`Operations Manager`) or **`engineer@ncpor-polaris.in`** (`Station Engineer`) in a controlled demo session, and rotate or re-seed credentials afterward. Do not share the `Administrator` account publicly.

---

## 4. Login Instructions

1. Ensure the backend (`npm --prefix backend run start` or `npm run dev`) and frontend (`http://localhost:5173`) are running, with the database seeded (`npm run db:seed`).
2. Open **`/login`** in your browser.
3. Enter the **Login ID** (email) and **Demo Password** from the table above.
4. Click **Access Operations Console**.
5. Upon authentication, the backend issues a signed `12h` JWT Bearer token containing the user's RBAC role and permission scopes, and records `LOGIN_SUCCESS` in `AuditLog`.

---

## 5. Password Reset & Rotation Instructions

### Option A: Authenticated Self-Service Rotation (`POST /api/auth/change-password`)
Any authenticated user can rotate their own password (minimum 8 characters) via the API:

```bash
curl -X POST http://localhost:4000/api/auth/change-password \
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"currentPassword":"<CURRENT_PASSWORD>","newPassword":"<NEW_STRONG_PASSWORD>"}'
```

The backend verifies the current password against the stored bcrypt hash, writes a new bcrypt hash (`cost = 10`) to the `User` table, and logs `PASSWORD_CHANGED` in `AuditLog`.

### Option B: Local / Prototype Database Reset via Seed Script
If a demo password is forgotten or needs to be restored to the documented baseline in development:
1. Update password values if desired in `backend/prisma/seed.ts`.
2. Run:
   ```bash
   npm run db:seed
   ```
   *(Note: `seed.ts` resets demonstration tables and re-hashes all seeded passwords using `bcryptjs`; do not run `seed.ts` against a live production database with real operational records.)*

---

## 6. Verification & Security Audit Summary

Authenticated login and RBAC authorization were verified via automated integration tests (`backend/tests/api.test.ts` via `npm test`) against the live Express + Prisma application:

- **All 6 accounts verified (`POST /api/auth/login` -> `HTTP 200`):**
  - `admin@ncpor-polaris.in` (`Administrator`)
  - `ops@ncpor-polaris.in` (`Operations Manager`)
  - `engineer@ncpor-polaris.in` (`Station Engineer`)
  - `logistics@ncpor-polaris.in` (`Logistics Manager`)
  - `viewer@ncpor-polaris.in` (`Viewer`)
  - `judge-demo@ncpor-polaris.in` (`Viewer` — Public Hackathon Demo)
- **Invalid credentials check:** Rejected with `HTTP 401` and logged as `LOGIN_FAILED` in `AuditLog`.
- **RBAC isolation verified (`HTTP 403` for `Viewer` / `judge-demo@ncpor-polaris.in`):**
  - Blocked from `POST /api/simulator/inject-fault` (`403`)
  - Blocked from `POST /api/telemetry/commands` (`403`)
  - Blocked from `POST /api/sync/connectivity` (`403`)
  - Blocked from `GET /api/auth/users` (`403`)
- **Frontend source check:** No passwords or JWT secrets exist in `frontend/src/`.
