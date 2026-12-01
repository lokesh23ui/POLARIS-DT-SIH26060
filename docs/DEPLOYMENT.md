# POLARIS-DT Deployment Guide

Frontend and backend are independently deployable.

## 1. Frontend Deployment (Netlify)

Configuration is pre-packaged in `frontend/netlify.toml`:
- **Base directory:** `frontend`
- **Build command:** `npm run build`
- **Publish directory:** `dist`
- **SPA Redirect:** `/* -> /index.html (200)`

### Netlify Environment Variables
Set in Netlify Site Settings:
- `VITE_API_URL` = `https://your-backend-domain.onrender.com` (or Railway/Fly.io/VPS URL)
- `VITE_WS_URL` = `https://your-backend-domain.onrender.com`

---

## 2. Backend & PostgreSQL Deployment (Render / Railway / Fly.io / Node VPS)

1. **Switch Prisma provider to PostgreSQL:**
   ```bash
   cd backend
   cp prisma/schema.postgresql.prisma prisma/schema.prisma
   ```
2. **Configure Production Environment Variables:**
   - `DATABASE_URL` = `postgresql://user:password@host:5432/polaris_dt?schema=public`
   - `JWT_SECRET` = strong random 256-bit secret
   - `CORS_ORIGIN` = `https://your-netlify-site.netlify.app`
   - `PORT` = `4000`
   - `MQTT_ENABLED` = `true` (or set `MQTT_BROKER_URL` if using an external managed MQTT broker)
3. **Build, Migrate & Seed:**
   ```bash
   npm install
   npx prisma generate
   npx prisma migrate deploy
   npm run db:seed
   npm run build
   npm start
   ```
4. **Health Check:**
   Point your hosting platform health check to `GET /api/health` (returns HTTP `200` when API and database are connected).
