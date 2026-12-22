# Workspace API

The backend of a team work-tracking service, a simplified Linear: many organizations share one
installation, and none of them can see another's data. It's written in TypeScript with NestJS and
PostgreSQL.

I'm building it to learn backend development properly, one lesson at a time, and the history follows
the lessons. What exists today: organizations over a REST API and an
operator's command line. Sign-in, permissions, projects and tasks come next.

- [`SPEC.md`](SPEC.md): what the finished application does.
- [`ARCHITECTURE.md`](ARCHITECTURE.md): how the code is arranged, and which parts may depend on which.
- [`openapi.json`](openapi.json): the API's contract, generated from the code.

## Run it

You need Node 26 (`.nvmrc`) and Docker.

```
npm ci
cp .env.example .env
docker compose up -d --wait
npx prisma migrate deploy
npx prisma db seed
npm run start:dev
```

The API is then on http://localhost:3000, with its documentation at http://localhost:3000/docs.

```
curl -s localhost:3000/organizations/acme
```

## Check it

```
npm run lint
npm run typecheck
npm test                 # unit tests
npm run test:int         # the repository against a real Postgres (needs Docker)
npm run test:e2e         # HTTP requests against the whole app (needs Docker)
```

The integration and end-to-end tests start a Postgres of their own, so they need neither a `.env`
nor the Compose database.
