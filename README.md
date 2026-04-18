# SmartSeason Field Monitoring System

A full-stack crop field management app built with Node.js, Express, and React.

## Features

- Role-based login (`Admin` and `Field Agent`)
- Admin can create fields and assign/reassign them to agents
- Agents can update field stages and add observations/notes
- Dashboard with:
  - total fields
  - status breakdown (`Active`, `At Risk`, `Completed`)
  - stage breakdown
- Field lifecycle stages:
  - `Planted`
  - `Growing`
  - `Ready`
  - `Harvested`

## Status Logic

Each field gets a computed status from its data:

- `Completed`: when stage is `Harvested`
- `At Risk`: when stage is `Growing` and planting date is more than 30 days ago
- `Active`: all other cases

## Credentials

All users share the same password:

- Password: `password123`
- Admin: `admin@smartseason.com`
- Agent 1: `agent1@smartseason.com`
- Agent 2: `agent2@smartseason.com`

## Run Locally

### 1) Backend

```bash
cd backend
npm install
npm run dev
```

Backend runs on `http://localhost:5000`.

### 2) Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend runs on `http://localhost:5173`.

