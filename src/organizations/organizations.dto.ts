import { z } from 'zod';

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


