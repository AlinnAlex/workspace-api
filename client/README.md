# client

A stand-in for the web client: a script that calls the Workspace API the way
a page would. It has its own `package.json`, like a frontend repository, and
takes its types from the API's `openapi.json` (lesson 13).

```
cd client
npm ci
npm run check            # generates src/api.d.ts from ../openapi.json, then type-checks
npm run show -- acme     # needs the API running (npm run start:dev at the root)
npm run rename -- acme "Acme Corp"   # the settings form's rename; also needs the API
```
