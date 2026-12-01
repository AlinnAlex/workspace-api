import type { components } from './api.js';

/** What `GET /organizations/:slug` answers, as the API's openapi.json says. */
export type Organization = components['schemas']['Organization'];
