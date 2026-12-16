<p align="center"><img src="design/logo/kanbot-logo.png" alt="Kanbot" width="360"></p>

# Kanbot

**Live demo:** https://kanbot-board.vercel.app (click "Try the demo", no sign-up, no backend needed)

> **Your sprint board with an AI teammate.** A personal todo app built around agile sprints (backlog → sprint → board) with a simple AI assistant that writes todos, plans sprints and summarises them.

A **1-week frontend project**. The backend is done. You build the React app.

| Folder | Status | What it is |
|---|---|---|
| [`server/`](server/) | ✅ Complete | Express 5 + TypeScript API: auth (JWT), projects, backlog, sprints, board, AI assistant (mock or real LLM) |
| [`client/`](client/) | ✅ Complete | React 19 + TypeScript + Vite, MUI, TanStack Query, Zustand, dnd-kit. Landing page at `/`, the app at `/projects` |
| [`docs/`](docs/) | 📄 | Requirements and implementation plan, in English and Arabic |
| [`design/`](design/) | 🎨 | Low-fidelity wireframes (no visual design) + logo |

## Documents

| | English | العربية |
|---|---|---|
| Requirements | [REQUIREMENTS.en.md](docs/REQUIREMENTS.en.md) | [REQUIREMENTS.ar.md](docs/REQUIREMENTS.ar.md) |
| Implementation plan + API design | [IMPLEMENTATION-PLAN.en.md](docs/IMPLEMENTATION-PLAN.en.md) | [IMPLEMENTATION-PLAN.ar.md](docs/IMPLEMENTATION-PLAN.ar.md) |

API contract (all request and response types): [`server/src/types/api.ts`](server/src/types/api.ts)

## Quick start

```bash
cd server
npm install
cp .env.example .env   # AI runs in free mock mode until you add AI_API_KEY
npm run seed           # demo@kanbot.dev / password123
npm run dev            # → http://localhost:4000/api/health
```

### Demo mode (frontend only, no backend)

The client can run without the server: with `VITE_DEMO_MODE=true` every API call is answered inside the browser
(`client/src/shared/demo/`), using the same sample data as `npm run seed` and the rule-based mock AI.
Changes are saved in `localStorage`; the **Reset demo** button in the top bar restores the sample data.

```bash
cd client
npm install
VITE_DEMO_MODE=true npm run dev      # on Windows PowerShell: $env:VITE_DEMO_MODE="true"; npm run dev
```

Deploy on Vercel: Root Directory `client`, add the env var `VITE_DEMO_MODE=true`. `client/vercel.json` handles the SPA routes.
Without that variable the client talks to the real API at `VITE_API_URL`.

Then follow the [implementation plan](docs/IMPLEMENTATION-PLAN.en.md#5-day-by-day-plan) day by day.

## Design

- `design/wireframes/*.png`: 12 greyscale wireframes (flow + 11 screens). They show **content and layout only**. Colours, typography and components are up to you.
- `design/logo/`: icon and logo (SVG + PNG, light and dark). Use them, recolour them, or make your own.
- `design/kanbot.figcraft` (source) and `design/kanbot.fig` (experimental Figma export).
