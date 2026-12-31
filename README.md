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
