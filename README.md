# SeatSurge — High-Concurrency Flash-Sale Ticketing Platform

SeatSurge is a full-stack, distributed event ticketing platform engineered to handle high-concurrency flash sales without double bookings. It combines an interactive **React + Vite** seat-booking experience with a **FastAPI + Redis + PostgreSQL** backend for atomic seat locking, virtual queue management, idempotent checkout, and downloadable **PDF QR e-tickets**.

---

## Key Features

- **5,040-Seat Interactive Stadium Map:** Tiered seating (`VIP`, `PREMIUM`, `STANDARD`) with zoom controls, accessibility indicators, and instant seat selection (up to 6 seats per booking).
- **Zero Double Bookings:** Atomic distributed seat holds in **Upstash Redis** (`120s` TTL) backed by **PostgreSQL** unique constraints (`UNIQUE(event_id, seat_id)`).
- **Virtual Waiting Room:** Fair FIFO queue powered by Redis Sorted Sets with session admission tokens.
- **Idempotent Checkout & PDF E-Tickets:** Safe payment retries via idempotency keys, optional pass-holder personalization, live HTML5 Canvas QR code generation, and client-side **PDF ticket export (`jsPDF`)**.
- **Fault-Tolerant Recovery:** Startup state reconstruction from PostgreSQL to Redis before marking the service ready (`/api/v1/health/readiness`), plus automatic expiry reaping for abandoned holds.
- **Responsive & Mobile-Friendly UI:** Clean consumer interface with evergreen event scheduling and full mobile navigation.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, Vite 5, Tailwind CSS 3, Lucide React, jsPDF, HTML5 Canvas QR |
| **Backend** | Python, FastAPI, Uvicorn, Pydantic v2, SQLAlchemy 2 (Async), asyncpg, Alembic |
| **Cache & Locks** | Redis (Upstash Cloud TLS `rediss://`), `redis-py`, Lua Scripts |
| **Database** | PostgreSQL |
| **Cloud & DevOps** | Vercel (Frontend + API Proxy Rewrites), Render (Backend), GitHub CI/CD, Docker Compose, NGINX |
| **Testing** | Pytest, pytest-asyncio, httpx, Locust |

---

## Production Architecture

```
Browser (Desktop / Mobile)
   │
   ▼  HTTPS (Same-Origin)
Vercel Edge CDN (React + Vite SPA)
   │  ├─ Static UI Assets
   │  └─ /api/* Rewrites (vercel.json) ─────────────────────┐
   │                                                         ▼
   │                                            Render Web Service (FastAPI)
   │                                               │                │
   │                                  TLS (rediss://)        Async (asyncpg)
   │                                               ▼                ▼
   │                                        Upstash Redis      PostgreSQL
   │                                   (Locks, Queue, Pub/Sub) (Events, Seats, Bookings)
```

---

## Project Structure

```
.
├── frontend/               # React + Vite + Tailwind consumer web app
│   ├── src/
│   │   ├── components/     # Navbar, Footer, Event & Seat Map UI components
│   │   ├── pages/          # LandingPage, QueuePage, SeatsPage, CheckoutPage
│   │   └── services/       # API client, seat map, queue, checkout, WebSocket
│   └── vercel.json         # Vercel SPA + /api/* proxy rewrite rules
├── backend/
│   ├── app/
│   │   ├── api/v1/         # Versioned REST endpoints & health/readiness probes
│   │   ├── core/           # Settings (pydantic-settings), logging
│   │   ├── db/             # Async SQLAlchemy engine & idempotent seeding
│   │   ├── models/         # Event, Seat, Booking, PaymentTransaction models
│   │   ├── schemas/        # Pydantic request/response schemas
│   │   ├── services/       # Hold, Queue, Payment, Recovery & Expiry Reaper
│   │   ├── redis/          # Upstash/Redis pool & atomic Lua scripts
│   │   ├── websocket/      # Real-time WebSocket manager
│   │   └── main.py         # FastAPI entrypoint
│   ├── tests/              # Pytest suite
│   ├── Dockerfile          # Production container build
│   └── requirements.txt    # Python dependencies
├── nginx/                  # Local reverse proxy & load balancer config
├── docs/                   # Architecture, API contract, and ADRs
├── docker-compose.yml      # Local multi-instance stack (PG, Redis, FastAPI x2, NGINX)
└── vercel.json             # Root Vercel build & rewrite config
```

---

## Local Development

### 1. Frontend
```bash
cd frontend
npm install
npm run dev
```

### 2. Backend (Local SQLite + In-Memory Redis)
```bash
python backend/run_local.py
```

### 3. Full Distributed Stack (Docker Compose)
```bash
cp .env.example .env
docker compose up --build -d
```
- API & Health: `http://localhost:8000/api/v1/health`
- Swagger Docs: `http://localhost:8000/docs`

### 4. Run Backend Tests
```bash
python -m pytest backend/tests -v
```
