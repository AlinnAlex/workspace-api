import createClient from 'openapi-fetch';
import type { paths } from './api.js';

// npm run rename -- <slug> "<new name>": renames an organization, the way the
// settings form of the web client would, and prints what the form would show
// under each input. Needs the API running on localhost:3000.
const slug = process.argv[2] ?? 'acme';
const name = process.argv[3] ?? '';

const api = createClient<paths>({ baseUrl: 'http://localhost:3000' });

// The form's own words for the codes it knows (SPEC section 13). The API may
// add codes at any time, so a code that isn't here gets the API's `detail`.
const MESSAGES = new Map([
  ['blank', 'Give your organization a name.'],
  ['too_long', 'That name is too long. Try a shorter one.'],
])

const { data, error, response } = await api.PATCH('/organizations/{slug}', {
  params: { path: { slug } },
  body: { name },
});
if (error) {
  console.error(`${response.status} ${error.title}`);
  if (error.errors) {
    // One message under each input the problem points at: "#/name" is the
    // name input.
    for (const fieldError of error.errors) {
      const message = MESSAGES.get(fieldError.code) ?? fieldError.detail;
      console.error(`  ${inputName(fieldError.pointer)}: ${message}`);
    }
  } else {
    console.error(`  ${error.detail}`);
  }
  process.exit(1);
}
console.log(`Renamed to ${data.name}`);

function inputName(pointer: string): string {
  return pointer === '#' ? '(the whole form)' : pointer.slice('#/'.length);
}
