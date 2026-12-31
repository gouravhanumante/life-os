# life-os

Fitness: a small self-hosted API for logging workouts and tracking progress.

Built with TypeScript, Fastify and PostgreSQL.

## Getting started

You need Node.js 22 or later and Docker.

```bash
npm install
cp .env.example .env
npm run db:up
npm run dev
```

The API listens on http://127.0.0.1:3400. Database migrations run at startup.

There is no login, so it only listens on your own machine by default. Don't expose it to the internet.

### Running everything in Docker

This needs only Docker, not Node.js:

```bash
docker compose --profile app up -d --build --wait
```

## Development

```bash
npm run typecheck
npm test          # needs the database from `npm run db:up`
```

Each test file creates its own temporary database and removes it afterwards.

## API

| Method and path | Purpose |
| --- | --- |
| `GET /health` | Whether the API and its database are up |
| `GET /exercises` | Every exercise, how many sets it has and when it was last done |
| `PATCH /exercises/:id` | Rename an exercise in all workouts |
| `POST /workouts` | Log a workout |
| `GET /workouts?from=&to=` | The latest 100 workouts, optionally in a date range |
| `GET /workouts/:id` | One workout |
| `PUT /workouts/:id` | Replace a workout, including all of its sets |
| `DELETE /workouts/:id` | Delete a workout |
| `GET /progress/personal-bests` | The heaviest set of each exercise |
| `GET /progress/weekly?from=&to=` | Workouts, sets and volume (reps × weight) per week |
| `PUT /body-weight/:date` | Record or correct the body weight of a day |
| `DELETE /body-weight/:date` | Delete a day's body weight |
| `PUT /body-weight/goal` | Set the target weight and date |
| `GET /body-weight` | The goal, the change still needed and the latest measurements |
| `GET /export/workouts.csv` | Every set ever logged, as a CSV file |

Dates are `YYYY-MM-DD` and weights are in kilograms. Use a weight of 0 for bodyweight sets. Exercises are created the first time you use them.

```bash
curl -X POST http://127.0.0.1:3400/workouts \
  -H 'content-type: application/json' \
  -d '{"performedOn":"2026-01-05","sets":[{"exercise":"Squat","reps":5,"weightKg":100}]}'
```
