# POLARIS-DT Demo Login Credentials Documentation

**Project:** POLARIS-DT (`SIH26060` – Polar Operations, Logistics, Asset & Research Infrastructure System – Digital Twin)  
**Scope:** Five Role-Based Demonstration Accounts (`MAITRI` & `BHARATI`) — Demo Identities Only (Not Real NCPOR Accounts)

---

## 1. Verified Demo Accounts

All five accounts below work identically in **both**:
1. **Netlify Frontend Demo Mode** (`https://polaris-dt-sih26060.netlify.app/login` — verified via SHA-256 digests in [demoData.ts](frontend/src/services/demoData.ts), never storing plaintext passwords in frontend code).
2. **Local Full-Stack Mode** (`http://localhost:5173/login` + Express/Prisma backend — stored as bcrypt hashes in [backend/prisma/seed.ts](backend/prisma/seed.ts)).

| Role | Login ID | Demo Password | Landing Route | Permissions |
| :--- | :--- | :--- | :--- | :--- |
| **Administrator** | `admin@ncpor-polaris.in` | `Polaris#Admin26!Ops` | `/` (Command Centre) | `*` (Full dashboard, user directory, audit logs, system configuration, reports, simulator, commands) |
| **Operations Manager** | `operations@ncpor-polaris.in` | `Polaris#Ops26!Ctrl` | `/` (Command Centre) | `view`, `acknowledge_alerts`, `resolve_alerts`, `manage_work_orders`, `manage_inventory`, `create_resupply`, `configure_thresholds`, `run_simulator`, `send_commands`, `sync_manage` |
| **Station Engineer** | `engineer@ncpor-polaris.in` | `Polaris#Eng26!Maint` | `/assets` (Assets & Maintenance) | `view`, `acknowledge_alerts`, `resolve_alerts`, `manage_work_orders`, `configure_thresholds`, `run_simulator`, `send_commands` |
| **Logistics Manager** | `logistics@ncpor-polaris.in` | `Polaris#Log26!Supply` | `/logistics` (Logistics & Inventory) | `view`, `acknowledge_alerts`, `manage_inventory`, `create_resupply` |
| **Viewer** *(Recommended for Public Judge Read-Only Access)* | `viewer@ncpor-polaris.in` | `Polaris#View26!Read` | `/` (Command Centre) | `view` (Strictly read-only; blocked with `403` on all configuration, command, simulator, inventory, work order, and sync mutations) |

---

## 2. Login URL & Account Status

- **Public Netlify URL:** `https://polaris-dt-sih26060.netlify.app/login`
- **Local Development URL:** `http://localhost:5173/login`
- **Account Status:** All 5 demo accounts are **Active** (`isActive: true`) across both `MAITRI` and `BHARATI`.

---

## 3. Recommended Account for Hackathon Judges

- **Read-Only Evaluation:** Share **`viewer@ncpor-polaris.in`** (`Polaris#View26!Read`) for safe read-only exploration of dashboards, 3D/2D Digital Twins, charts, and reports.
- **Interactive Role Demos:** Use **`operations@ncpor-polaris.in`**, **`engineer@ncpor-polaris.in`**, or **`logistics@ncpor-polaris.in`** to demonstrate fault injection, work orders, inventory IN/OUT, and alert resolution, or **`admin@ncpor-polaris.in`** for full RBAC & audit log inspection.

---

## 4. Login & Session Persistence Instructions

1. Open `https://polaris-dt-sih26060.netlify.app/login`.
2. Enter the **Operator Email** and **Demo Password** from the table above (click the eye icon to toggle password visibility if needed).
3. Click **Access Operations Console**.
4. You will be redirected to your role-specific dashboard. Browser refreshes preserve the active session (`12h` expiry); click the header Sign Out button to clear the session.

---

## 5. Password Reset / State Reset Instructions

- **Netlify Frontend Demo Mode:** Demo data and session state are stored in browser `localStorage` (`polaris_demo_state_v1`, `polaris_demo_session_v1`). Clearing site data resets the demo dataset to nominal baseline; updating a demo password requires updating its SHA-256 digest in `frontend/src/services/demoData.ts` and `backend/prisma/seed.ts`.
- **Full-Stack Backend Mode:** Authenticated users can rotate their password via `POST /api/auth/change-password`, or developers can reset local SQLite demo data with `npm run db:seed`.

---

## 6. Verification Confirmation

Verified via automated tests (`npm test`: **7/7** backend integration tests + **3/3** frontend Demo Engine tests) and live Playwright browser testing against `https://polaris-dt-sih26060.netlify.app`:
- All 5 demo accounts authenticate cleanly and receive their exact assigned role.
- Invalid passwords are rejected with `"Invalid email or password"`.
- `Viewer` role is blocked (`403`) from simulator fault injection, remote commands, connectivity changes, and user directory endpoints.
