import { z } from 'zod';
import { Organization, PLANS } from './organization.js';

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
  description: z.string().optional().nullable(),
  timezone: z.string().optional()
});


export const updateOrganizationBody = z.object({
  name: z.string().optional(),
  description: z.string().optional().nullable(),
  timezone: z.string().optional()
});

export type UpdateOrganizationBody = z.infer<typeof updateOrganizationBody>;
export type CreateOrganizationBody = z.infer<typeof createOrganizationBody>;

/**
 * An organization as the API shows it, in JSON. A schema rather than an
 * interface, because an interface is erased when the code is compiled: the
 * OpenAPI document is generated from what still exists while the app runs.
 */
export const organizationResponse = z
  .object({
    slug: z.string(),
    name: z.string(),
    plan: z.string().meta({
      description:
        "The organization's plan. More plans may be added: show one you don't know by its name.",
      'x-extensible-enum': PLANS,
    }),
    createdAt: z.string().meta({
      format: 'date-time',
      description: 'When it was created, as an ISO 8601 timestamp in UTC.',
    }),
    description: z.string().nullable(),
    timezone: z.string()
  })
  .meta({ id: 'Organization' });
export type OrganizationResponse = z.infer<typeof organizationResponse>;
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
    description: organization.description,
    timezone: organization.timezone,
    createdAt: organization.createdAt.toISOString(),
  };
}


