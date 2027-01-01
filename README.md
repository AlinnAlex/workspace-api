# Workspace API

The backend of a team work-tracking service, a simplified Linear: many organizations share one
installation, and none of them can see another's data. It's written in TypeScript with NestJS and
PostgreSQL.

I'm building it to learn backend development properly, one lesson at a time, and the history follows
the lessons. What exists today: organizations, registration and sign-in over a REST API, and an
operator's command line. Permissions, projects and tasks come next.

The API's contract is [`openapi.json`](openapi.json), generated from the code.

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

## Run it as production does

```
npm run start:replicas
npm run smoke
docker compose stop api proxy
```

Two copies of the build run behind an nginx proxy, on http://localhost:8080, and any request can
reach either of them. So the API keeps nothing in its own memory that the other copy would need to
know. The smoke test sends 20 seconds of light traffic through the proxy and fails on one wrong
answer.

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
