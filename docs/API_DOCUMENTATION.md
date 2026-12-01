# POLARIS-DT API Documentation

Base URL: `http://localhost:4000/api` (configured via `VITE_API_URL`)  
Authentication: `Authorization: Bearer <jwt_token>`

## Health & Auth
- `GET /health` — Service and database connectivity health check.
- `POST /auth/login` — Body: `{ email, password }`. Returns `{ token, user }`.
- `GET /auth/me` — Returns authenticated user profile and RBAC permissions.
- `POST /auth/logout` — Records logout in audit log.
- `POST /auth/change-password` — Body: `{ currentPassword, newPassword }`. Rotates authenticated user's bcrypt password hash and logs `PASSWORD_CHANGED`.
- `GET /auth/users` — Lists users (Admin / Operations Manager only).
- `GET /auth/roles` — Lists RBAC roles and permission scopes.

## Stations & Digital Twin
- `GET /stations` — Returns Maitri & Bharati overviews with latest energy, environmental, health, and alert aggregates.
- `GET /stations/:code/twin` — Returns buildings, linked assets, sensors, maintenance history, and active alerts for `MAITRI` or `BHARATI`.

## Telemetry & Simulated Commands
- `GET /telemetry/energy?station=&limit=` — Historical simulated energy records.
- `GET /telemetry/environment?station=&limit=` — Historical simulated environmental & water records.
- `GET /telemetry/sensors?station=` — Sensor list and current thresholds.
- `PATCH /telemetry/sensors/:id/thresholds` — Updates demo thresholds (`configure_thresholds` permission).
- `POST /telemetry/commands` — Dispatches confirmed simulated command (`GENERATOR_START`, `GENERATOR_STOP`, `LOAD_SHED_NONCRITICAL`) via MQTT (`send_commands` permission).

## Assets & Maintenance
- `GET /assets?station=&category=&search=` — Searchable, filterable asset registry.
- `POST /assets/:id/maintenance` — Logs maintenance record and updates inspection schedule.
- `GET /assets/work-orders?station=` — Lists work orders.
- `POST /assets/work-orders` — Creates a work order.
- `PATCH /assets/work-orders/:id` — Updates work order status (`OPEN`, `IN_PROGRESS`, `COMPLETED`, `DEFERRED`).

## Logistics & Inventory
- `GET /inventory?station=&category=` — Lists inventory items with `estimatedDaysRemaining` demo forecast.
- `POST /inventory/:id/transaction` — Logs `IN`, `OUT`, or `ADJUST` transaction and recalculates stock status.
- `GET /inventory/resupply` — Lists resupply requests and shipments.
- `POST /inventory/resupply` — Creates a resupply request.
- `PATCH /inventory/resupply/:id` — Advances resupply shipment status (`PENDING` -> `APPROVED` -> `IN_TRANSIT` -> `DELIVERED`).

## Alert Intelligence
- `GET /alerts?station=&severity=&status=` — Lists rule-generated alerts.
- `POST /alerts/:id/acknowledge` — Acknowledges alert.
- `POST /alerts/:id/assign` — Assigns alert to technician.
- `POST /alerts/:id/resolve` — Marks alert resolved and re-evaluates rules.

## Offline Synchronization & Connectivity
- `GET /sync/events?station=` — Lists server synchronization events.
- `POST /sync/batch` — Synchronizes offline-queued events with unique `eventId` deduplication and conflict detection.
- `POST /sync/resolve-conflict/:id` — Resolves flagged timestamp conflicts (`ACCEPT_CLIENT` | `KEEP_SERVER`).
- `POST /sync/connectivity` — Updates simulated station connectivity mode (`NORMAL`, `LIMITED`, `HIGH_LATENCY`, `OFFLINE`, `RECONNECTING`).

## IoT Simulator
- `GET /simulator/state` — Returns current simulator speed, running status, and station fault profiles.
- `POST /simulator/control` — `{ action: 'START'|'STOP'|'STEP', speedMultiplier?: 1|2|5 }`.
- `POST /simulator/inject-fault` — `{ stationCode: 'MAITRI'|'BHARATI', fault }`.
- `POST /simulator/override` — `{ stationCode, sensorCode, value }`.

## Analytics & Architecture
- `GET /analytics/reports?type=&station=&from=&to=` — Computes operational report payloads from database records.
- `GET /analytics/export.csv?type=&station=` — Downloads CSV export.
- `GET /analytics/audit-logs` — Security & operations audit trail (Admin / Ops Manager).
- `GET /analytics/architecture` — Live MQTT broker & database record metrics.
