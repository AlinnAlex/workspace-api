import { z } from 'zod';
import type { User } from './user.js';

/** What a person fills in to register. Types only: the rules are the service's. */
export const registerBody = z.object({
  email: z.string(),
  displayName: z.string(),
  password: z.string(),
});
export type RegisterBody = z.infer<typeof registerBody>;

/** An account, as its owner sees it. */
export const userResponse = z
  .object({ email: z.string(), displayName: z.string() })
  .meta({ id: 'User' });
export type UserResponse = z.infer<typeof userResponse>;

export function toUserResponse(user: User): UserResponse {
  return { email: user.email, displayName: user.displayName };
}
