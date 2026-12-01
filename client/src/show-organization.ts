import createClient from 'openapi-fetch';
import type { paths } from './api.js';
import type { Organization } from './organization.js';

// npm run show -- <slug>: prints one organization, the way a page of the web
// client would show it. Needs the API running on localhost:3000.
const slug = process.argv[2] ?? 'acme';

// A fetch wrapper typed from openapi.json: the URLs, the parameters, the
// bodies and the answers all come from `paths`.
const api = createClient<paths>({ baseUrl: 'http://localhost:3000' });

const { data, error, response } = await api.GET('/organizations/{slug}', {
  params: { path: { slug } },
});
if (error) {
  // A ProblemDetails, the body the spec gives this route's 404.
  console.error(`${response.status} ${error.title}: ${error.detail}`);
  process.exit(1);
}
print(data);

function print(organization: Organization): void {
  console.log(`${organization.name} (${organization.plan} plan)`);
  console.log(`  created: ${organization.createdAt.slice(0, 10)}`);
}
