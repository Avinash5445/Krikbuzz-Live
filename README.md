# Krikbuzz Live

A mobile-first live cricket match centre with ball-by-ball updates, over predictions, fan chat, AI commentary and match questions.

The `demo` match is **simulated** with fictional teams. It is not real match data.

**Live demo:** https://krikbuzz-live-henna-tau.vercel.app/.

## Features

- JWT sign-up and login with `fan` and `admin` roles
- Live scoreboard over WebSocket, with replay of missed balls on reconnect
- Redis Pub/Sub fan-out
- Over predictions and leaderboard
- Fan chat with rate limiting (5 messages per 10 seconds) and moderation
- AI commentary, innings highlights and "Ask the match" answered from stored data
- Offline scorecard, wicket alerts (while the app is open) and voice questions

## Tech stack

Java 17, Spring Boot 3.3, PostgreSQL 16, Redis 7, React 18, TypeScript, Vite, Tailwind CSS, Gemini API.

## Run locally

You need Docker, Java 17+, Maven 3.9+ and Node 18+.

```bash
docker compose up -d --wait

# terminal 1
cd backend && mvn spring-boot:run

# terminal 2
cd frontend && npm install && npm run dev
```

Open http://localhost:5173.

A local-only admin is created automatically: `admin@krikbuzz.local` / `admin12345`. Production does not use this account or these defaults.

## Environment variables

| Variable | Used by | Purpose |
|---|---|---|
| `DATABASE_URL` | backend | PostgreSQL connection (production) |
| `REDIS_URL` | backend | Redis connection |
| `JWT_SECRET` | backend | Token signing key, at least 32 characters |
| `ALLOWED_ORIGINS` | backend | Frontend URLs, comma-separated |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | backend | Admin account created at startup |
| `GEMINI_API_KEY` | backend | Enables AI features |
| `GEMINI_MODEL` | backend | Defaults to `gemini-3.5-flash-lite` |
| `AI_COMMENTARY` | backend | `false` uses template lines |
| `BALL_INTERVAL_MS` | backend | Simulator speed, default `2500` |
| `VITE_WS_URL` | frontend | `wss://<backend-domain>/ws` in production |

Without a Gemini key, commentary and highlights use templates, chat uses a small word list, and "Ask the match" accepts only a few exact questions.

## API

| Method | Path | Access |
|---|---|---|
| GET | `/api/health` | public |
| POST | `/api/auth/signup`, `/api/auth/login` | public |
| GET | `/api/matches` | public |
| GET | `/api/matches/:id/balls?since=<seq>` | public |
| GET | `/api/matches/:id/leaderboard` | public |
| POST | `/api/matches/:id/predictions`, `/chat`, `/ask` | signed in |
| POST | `/api/matches/:id/simulate` | admin |
| WebSocket | `/ws?matchId=<id>&since=<seq>` | public |

## Contract check

With the app running (Node 22+):

```bash
node scripts/verify.mjs
```

## Deployment

The backend, PostgreSQL and Redis run on Railway (root directory `backend`). The frontend runs on Vercel (root directory `frontend`), and `vercel.json` forwards `/api/*` to Railway.

## Known limitations

- Demo data grows continuously, as old games are not deleted.
- Chat history is not saved.
- Wicket alerts do not arrive when the app is closed.
