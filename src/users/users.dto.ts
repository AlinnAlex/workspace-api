import { z } from 'zod';

/** What a person fills in to register. Types only: the rules are the service's. */
export const registerBody = z.object({
  email: z.string(),
  displayName: z.string(),
  password: z.string(),
});
export type RegisterBody = z.infer<typeof registerBody>;
