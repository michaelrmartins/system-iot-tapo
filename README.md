<div align="center">

<img src="docs/example/tapo_icon.webp" alt="TP-Link Tapo P110" width="120" />

# Tapo P110 Dashboard

A self-hosted web dashboard for **TP-Link Tapo P110** smart plugs, built on telemetry already stored in **InfluxDB**.

![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)
![ECharts](https://img.shields.io/badge/ECharts-5-AA344D?logo=apacheecharts&logoColor=white)
![InfluxDB](https://img.shields.io/badge/InfluxDB-1.x-22ADF6?logo=influxdb&logoColor=white)

</div>

---

## Features

- **Automatic device discovery** – plugs are found from the InfluxDB `topic` tag, so new P110s appear with no code changes.
- **Device page** – live power, current, voltage, energy used today / this month and cost, Wi-Fi signal, and the plug's technical data, plus power and voltage charts.
- **Overview page** – every plug in one table with totals for power, current, energy and cost.
- **Two-phase voltage chart** – voltage per electrical phase, using the plugs you choose in `.env`.
- **Cost in R$** – kWh × your energy tariff.
- **Monthly consumption ranking** – kWh and cost per plug for the current month.
- **Auto-refresh** every 30 seconds, with selectable time ranges.

## Screenshots

### Device page

Live energy readings, Wi-Fi signal gauge, the plug's technical data and power / voltage / current history.

<p align="center">
  <img src="docs/screenshots/home-1.png" alt="Device page" width="900" />
</p>

### Overview page

Totals across all plugs and a per-device table with online / offline status.

<p align="center">
  <img src="docs/screenshots/consolidado-1.png" alt="Overview page – summary and devices table" width="900" />
</p>

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/consolidado-2.png" alt="Voltage per phase chart" /></td>
    <td align="center"><img src="docs/screenshots/consolidado-3.png" alt="Monthly consumption per device chart" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Voltage per electrical phase</sub></td>
    <td align="center"><sub>Monthly consumption per device</sub></td>
  </tr>
</table>

## Architecture

```mermaid
flowchart LR
    P[Tapo P110 plugs] -->|telemetry| I[(InfluxDB 1.x)]
    B[Backend<br/>FastAPI] -->|InfluxQL over HTTP| I
    F[Frontend<br/>React + nginx] -->|/api/*| B
    U((Browser)) --> F
```

| Service    | Stack                                          | Role                                       |
| ---------- | ---------------------------------------------- | ------------------------------------------ |
| `backend`  | Python 3.12, FastAPI, httpx                    | Queries InfluxDB and serves the JSON API   |
| `frontend` | React 18, Vite, TypeScript, Tailwind, ECharts | Dashboard UI, served by nginx              |

> InfluxDB is **not** part of the compose stack — point the backend at your existing instance.

## Quick start

**Requirements:** Docker with Docker Compose, and an InfluxDB 1.x database that already receives Tapo telemetry.

```bash
# 1. Configure
cp .env.example .env
# edit .env: InfluxDB host, credentials, tariff, phase topics…

# 2. Run
docker compose up -d --build

# 3. Open the dashboard
#    http://localhost:8080
```

## Configuration

All settings live in `.env`:

| Variable                     | Default               | Description                                                     |
| ---------------------------- | --------------------- | --------------------------------------------------------------- |
| `INFLUXDB_HOST`              | `localhost`           | InfluxDB host (`host.docker.internal` if it runs on the Docker host) |
| `INFLUXDB_PORT`              | `8086`                | InfluxDB port                                                   |
| `INFLUXDB_SSL`               | `false`               | Use HTTPS                                                       |
| `INFLUXDB_DATABASE`          | —                     | Database name (e.g. `tasmota`)                                  |
| `INFLUXDB_USERNAME` / `INFLUXDB_PASSWORD` | —        | Credentials (optional)                                          |
| `INFLUXDB_MEASUREMENT`       | `tapo`                | Measurement holding the plug data                               |
| `ENERGY_TARIFF_BRL_PER_KWH`  | `1.32`                | Energy price in R$/kWh                                          |
| `VOLTAGE_PHASE_1_TOPIC`      | —                     | `topic` of the plug on phase 1                                  |
| `VOLTAGE_PHASE_2_TOPIC`      | —                     | `topic` of the plug on phase 2                                  |
| `DEVICE_LOOKBACK`            | `30d`                 | How far back to look for plugs                                  |
| `ONLINE_THRESHOLD_SECONDS`   | `300`                 | Max age of the last reading before a plug is offline            |
| `TZ`                         | `America/Sao_Paulo`   | Timezone for the "today" / "this month" totals                  |
| `FRONTEND_PORT`              | `8080`                | Port the dashboard is published on                              |

## Expected data

The dashboard reads one measurement (default `tapo`):

- **Tags:** `name` (display name), `topic` (e.g. `tapo/fridge-p110`)
- **Fields:** `power_w`, `voltage_v`, `current_a`, `consumption_today_kwh`, `consumption_this_month_kwh`, `rssi`, `led`

Any extra fields are shown automatically in the plug's technical data card.

## API

| Endpoint                        | Description                                         |
| ------------------------------- | --------------------------------------------------- |
| `GET /api/devices`              | Latest reading per device, totals and costs         |
| `GET /api/series?topic=&range=` | Power, voltage and current history for one device   |
| `GET /api/voltage?range=`       | Voltage history per device                          |
| `GET /api/config`               | Public settings (tariff, phases, …)                 |
| `GET /api/health`               | Health check                                        |

## Development

```bash
# Backend (export the .env variables first)
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Frontend (proxies /api to http://localhost:8000; override with VITE_API_PROXY)
cd frontend
npm install
npm run dev

# Type-check + production build
npm run build
```

## Project structure

```
.
├── backend/            # FastAPI service (InfluxDB queries, JSON API)
├── frontend/           # React + Vite dashboard, served by nginx
├── docs/example/       # Original Grafana dashboard and the P110 icon
├── docker-compose.yml
└── .env.example
```
