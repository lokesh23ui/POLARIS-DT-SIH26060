# POLARIS-DT Installation Guide

## Prerequisites
- **Node.js** v20+ (tested on Node v26.14.0)
- **npm** v10+
- **PostgreSQL** 15+ (optional for production; local development uses SQLite via Prisma automatically)

## Step-by-Step Setup

1. **Install dependencies across root, backend, and frontend:**
   ```bash
   npm install
   npm --prefix backend install
   npm --prefix frontend install
   ```

2. **Configure environment variables:**
   - Backend (`backend/.env`):
     ```env
     PORT=4000
     NODE_ENV=development
     DATABASE_URL="file:./dev.db"
     JWT_SECRET="replace-with-strong-secret"
     CORS_ORIGIN="http://localhost:5173"
     MQTT_PORT=1883
     MQTT_ENABLED=true
     ```
   - Frontend (`frontend/.env`):
     ```env
     VITE_API_URL="http://localhost:4000"
     VITE_WS_URL="http://localhost:4000"
     ```

3. **Generate Prisma client, run migrations, and seed database:**
   ```bash
   cd backend
   npx prisma generate
   npx prisma migrate dev --name init
   npm run db:seed
   ```

4. **Start the full stack:**
   From repository root:
   ```bash
   npm run dev
   ```
   - Frontend UI: `http://localhost:5173`
   - Backend API & WebSocket: `http://localhost:4000`
   - Embedded MQTT Broker: `mqtt://127.0.0.1:1883`

## Seeded Demonstration Accounts

See [DEMO_LOGIN_CREDENTIALS.md](../DEMO_LOGIN_CREDENTIALS.md) for the complete RBAC credential matrix, permissions, password rotation instructions, and the restricted public hackathon demo account (`judge-demo@ncpor-polaris.in`).

| Role | Email | Permissions Summary |
| :--- | :--- | :--- |
| Viewer (Public Demo) | `judge-demo@ncpor-polaris.in` | Strictly read-only public hackathon demonstration account |
| Administrator | `admin@ncpor-polaris.in` | Full system access, user directory, audit logs |
| Operations Manager | `ops@ncpor-polaris.in` | Alerts, work orders, inventory, thresholds, simulator, commands, sync |
| Station Engineer | `engineer@ncpor-polaris.in` | Alerts, work orders, thresholds, simulator, commands |
| Logistics Manager | `logistics@ncpor-polaris.in` | Inventory IN/OUT, resupply requests, alert acknowledgment |
| Viewer | `viewer@ncpor-polaris.in` | Read-only operational visibility |

## Running Tests & Production Builds

```bash
# Run backend integration & frontend unit tests
npm test

# Build backend and frontend (including PWA Service Worker)
npm run build
```
