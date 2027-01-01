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
echo "ACCESS_TOKEN_SECRET=$(node -p "crypto.randomBytes(32).toString('base64url')")" >> .env
docker compose up -d --wait
npx prisma migrate deploy
npx prisma db seed
npm run start:dev
```

The third line makes a secret of your own, which signs the access tokens. The app doesn't start without
one.

The API is then on http://localhost:3000, with its documentation at http://localhost:3000/docs.

```
curl -s localhost:3000/organizations/acme
```

Signing in gives you the token of a session, good for 30 days, and that one gets you access tokens, good
for 15 minutes each:

```
curl -s localhost:3000/users -H 'Content-Type: application/json' \
  -d '{"email": "dana@example.com", "displayName": "Dana", "password": "three small cats"}'
SESSION=$(curl -s localhost:3000/sessions -H 'Content-Type: application/json' \
  -d '{"email": "dana@example.com", "password": "three small cats"}' | jq -r .token)
ACCESS=$(curl -s -X POST localhost:3000/sessions/current/access-token \
  -H "Authorization: Bearer $SESSION" | jq -r .accessToken)
curl -s localhost:3000/users/me -H "Authorization: Bearer $ACCESS"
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
