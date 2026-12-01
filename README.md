# POLARIS-DT (SIH26060)

**Polar Operations, Logistics, Asset & Research Infrastructure System – Digital Twin**  
*One Connected Intelligence Platform for India's Antarctic Research Stations*

Developed as a working software prototype for **SIH26060** — Ministry of Earth Sciences (MoES) / National Centre for Polar and Ocean Research (NCPOR).

> **Simulated & Illustrative Data Notice:**  
> All spatial digital twin layouts, sensor streams, energy meters, and operational records in this prototype are clearly marked **SIMULATED / DEMO DATA** and **ILLUSTRATIVE DIGITAL TWIN** models. They do not represent official NCPOR blueprints or live station telemetry. Public station context reflects published NCPOR information for **Maitri** (Schirmacher Oasis, est. 1989) and **Bharati** (Larsemann Hills, est. 2012).

---

## Core Modules Implemented

1. **Command Centre** — Live station status cards for Maitri & Bharati, KPIs computed dynamically from database & simulator streams, energy/environmental trends, station comparison, alert severity summary.
2. **Interactive 3D Digital Twin (Three.js + 2D Fallback)** — Clickable 3D models for Maitri (steel-stilt main building, Lake Priyadarshini pump house, fuel farm, fuel station, summer camp, containerized modules, lab/quarters) and Bharati (aerodynamic composite shell, seawater RO pump house, fuel farm, heliport fuel station, summer camp, emergency shelters, satellite/container modules), with building health, sensors, maintenance history, and active alerts inspector.
3. **Energy Intelligence** — Generator state, power generation vs load, fuel reserve & burn rate, battery ESS SOC, 3-phase voltage/current, efficiency, comparison charts, and confirmed simulated remote commands.
4. **Environmental & Water Monitoring** — Indoor/outdoor temperature, humidity, atmospheric pressure, wind speed/direction, snowfall, water system parameters, configurable demo thresholds, and rule-based alerts.
5. **Asset & Maintenance Management** — Registry across all 9 infrastructure categories, search/filter, maintenance logging, scheduling, and work order lifecycle.
6. **Logistics & Inventory Control** — Stock tracking across 7 categories with `NORMAL`, `LOW STOCK`, `CRITICAL`, and `EXPIRED` status, IN/OUT transactions, resupply shipment tracking, and configurable demand forecasting.
7. **Alert Intelligence** — Rule-evaluated alerts tied strictly to station telemetry, sensor thresholds, connectivity, and inventory state, with Acknowledge, Assign, and Resolve workflows.
8. **Low-Connectivity & Offline-First System** — PWA Service Worker caching, IndexedDB snapshot & event queue, store-and-forward batch sync, duplicate `eventId` protection, conflict detection/resolution, and an interactive Connectivity Simulator (`NORMAL`, `LIMITED`, `HIGH_LATENCY`, `OFFLINE`, `RECONNECTING`).
9. **IoT Sensor Simulator** — Configurable simulation speed (`1x`, `2x`, `5x`), start/stop/step, per-sensor manual overrides, and one-click fault injection (`GENERATOR_FAILURE`, `POWER_LOAD_SPIKE`, `FUEL_SHORTAGE`, `TEMP_EXCURSION`, `WATER_PUMP_FAILURE`, `SENSOR_DISCONNECT`, `NETWORK_INTERRUPTION`, `RESET_NOMINAL`).
10. **Analytics & Reports** — 9 database-driven operational reports, date/station filters, CSV export, and printable summaries.
11. **System Architecture & Geospatial Map** — 9-layer telemetry pipeline view, live embedded Aedes MQTT broker metrics, and Leaflet geospatial plot of Maitri & Bharati.
12. **Authentication, RBAC & Audit Trails** — JWT auth with bcrypt password hashing, 5 roles (`Administrator`, `Operations Manager`, `Station Engineer`, `Logistics Manager`, `Viewer`), and security audit logs.

---

## Deployment Architecture & Dual-Mode Operation

- **Netlify Standalone Demo Mode (`https://polaris-dt-sih26060.netlify.app`)**: When `VITE_API_URL` is not configured on a hosted static domain, the frontend automatically operates in **Self-Contained Frontend Demo Mode** backed by `localStorage` and IndexedDB (`frontend/src/services/demoEngine.ts`), with SHA-256 demo credential verification, RBAC permission enforcement, live simulated telemetry ticks, and client-side CSV exports—eliminating `"Failed to fetch"` errors without requiring an external backend server.
- **Local Full-Stack Mode (`npm run dev`)**: When running locally (`localhost`) or with `VITE_API_URL` configured, the frontend connects directly to the Express + Prisma + Socket.IO + Aedes MQTT backend (`backend/`).

## Quick Start (Local)

```bash
# 1. Install dependencies
npm run install:all

# 2. Run database migrations & seed demo data (SQLite local dev fallback)
npm run db:migrate
npm run db:seed

# 3. Start both Backend API/MQTT/WS (port 4000) and Frontend Vite PWA (port 5173)
npm run dev
```

See [docs/INSTALLATION.md](docs/INSTALLATION.md), [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md), and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for full details and seeded demo accounts.
