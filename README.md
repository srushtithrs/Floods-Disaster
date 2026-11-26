# ResQLink — Smart Disaster Relief Coordination System

Full-stack Disaster Relief & Emergency Coordination Platform built with React, Tailwind CSS, Leaflet + OpenStreetMap, Recharts, Node.js, Express, Socket.IO, and MySQL / built-in SQLite.

## Project Structure

- `client/` — React + Vite + Tailwind CSS frontend (Home, SOS + Voice SOS + Offline Queue, Live Map + Heatmap + Safe Zones, Volunteer Hub, Real-time Chat, Donations + Receipts, Resource Inventory, Admin Analytics)
- `server/` — Node.js + Express + Socket.IO REST & real-time API with AI triage classification, Smart Volunteer Matching, and Resource Shortage Prediction
- `database/` — MySQL Workbench schema (`schema.sql`) and seed script (`seed.sql`)

## Quick Start (Zero-Config Local Mode)

The backend uses `DB_DRIVER=sqlite` (via Node's built-in `node:sqlite`) by default and auto-seeds demo users, emergencies, camps, hazard zones, resources, and donations on first boot.

1. **Install dependencies** (already installed if setup completed):
   ```powershell
   npm run install:all
   ```
2. **Start Backend** (Terminal 1):
   ```powershell
   npm run dev:server
   ```
   Runs at `http://localhost:5000`.
3. **Start Frontend** (Terminal 2):
   ```powershell
   npm run dev:client
   ```
   Runs at `http://localhost:5173`.

## Switching to MySQL Server / MySQL Workbench

1. Run `database/schema.sql` (and optionally `database/seed.sql`) in MySQL Workbench.
2. Update `server/.env`:
   ```env
   DB_DRIVER=mysql
   DB_HOST=localhost
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=your_mysql_password
   DB_NAME=resqlink
   ```
3. Restart the backend server.

## Demo Accounts (Password: `Password123!`)

- **Admin Coordinator:** `admin@resqlink.org`
- **Volunteer:** `arjun.volunteer@resqlink.org`
- **Citizen (Affected):** `ravi.citizen@resqlink.org`
- **Donor:** `meera.donor@resqlink.org`

## Testing

```powershell
npm --prefix server test
npm --prefix client run build
```
