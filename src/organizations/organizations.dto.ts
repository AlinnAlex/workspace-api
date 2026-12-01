import { z } from 'zod';
import { Organization, Plan } from './organization.js';

// What each request body must look like before the controller hands it to the
// service. The global pipe (app.module.ts) checks a body against its schema,
// answers 400 with every problem it finds, and passes on only the fields
// listed here: anything else the client sent is dropped.
//
// Shape only, as before: whether a value is allowed (the name's length, the
// slug's characters) is a rule, and rules stay in the service.

export const createOrganizationBody = z.object({
  name: z.string(),
  slug: z.string().optional(),
});

/** A PATCH holds the fields to change. The name is the only one a client may change. */
export const updateOrganizationBody = z.object({
  name: z.string(),
});

export type UpdateOrganizationBody = z.infer<typeof updateOrganizationBody>;
export type CreateOrganizationBody = z.infer<typeof createOrganizationBody>;

// What a client gets back. Like a request body, a response has a shape of its
// own, written for the client: it is not the organization the code works with
// (organization.ts), and not the table's row.
//
// It lists the fields a client may see, and nothing else: the internal ones
// (the database id, the operator's note) aren't here, and a field added to the
// table or to Organization stays out until someone adds it here on purpose.

/** An organization as the API shows it, in JSON. */
export interface OrganizationResponse {
  slug: string;
  name: string;
  plan: Plan;
  /** When it was created, as an ISO 8601 timestamp in UTC. */
  createdAt: string;
}

/**
 * Builds the response field by field. An object literal, not a spread:
 * `{ ...organization }` would copy every field the object has, including the
 * ones its type doesn't mention.
 */
export function toOrganizationResponse(
  organization: Organization,
): OrganizationResponse {
  return {
    slug: organization.slug,
    name: organization.name,
    plan: organization.plan,
    createdAt: organization.createdAt.toISOString(),
  };
}


