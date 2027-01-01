import { z } from 'zod';
import type { StartedSession } from './sessions.service.js';
import { User } from '../users/user.js';
import { Caller } from '../common/caller.js';

/** What a person fills in to sign in. */
export const signInBody = z.object({
  email: z.string(),
  password: z.string(),
});
export type SignInBody = z.infer<typeof signInBody>;

const expiresAt = z.string().meta({
  format: 'date-time',
  description: 'When the session ends, as an ISO 8601 timestamp in UTC.',
});

/** The answer to signing in. */
export const newSessionResponse = z
  .object({
    token: z.string().meta({
      description:
        'Send it with every request, as "Authorization: Bearer <token>". It is shown only here, and whoever has it is signed in as this user.',
    }),
    expiresAt,
  })
  .meta({ id: 'NewSession' });
export type NewSessionResponse = z.infer<typeof newSessionResponse>;

export function toNewSessionResponse(
  session: StartedSession,
): NewSessionResponse {
  return {
    token: session.token,
    expiresAt: session.expiresAt.toISOString(),
  };
}

/** Who is signed in, and until when. */
export const sessionResponse = z
  .object({
    user: z.object({ email: z.string(), displayName: z.string() }),
    expiresAt,
  })
  .meta({ id: 'Session' });
export type SessionResponse = z.infer<typeof sessionResponse>;

export function toSessionResponse(user: User, caller: Caller): SessionResponse {
  return {
    user: { email: user.email, displayName: user.displayName },
    expiresAt: caller.expiresAt.toISOString(),
  };
}

/** A token for the routes outside /sessions. */
export const accessTokenResponse = z
  .object({
    accessToken: z.string().meta({
      description:
        'For the routes outside /sessions: send it as "Authorization: Bearer <accessToken>". Anybody who holds it can read what it says.',
    }),
    expiresAt: z.string().meta({
      format: 'date-time',
      description:
        'When the access token stops working, as an ISO 8601 timestamp in UTC. Ask for a new one before then.',
    }),
  })
  .meta({ id: 'AccessToken' });
export type AccessTokenResponse = z.infer<typeof accessTokenResponse>;

export function toAccessTokenResponse(issued: {
  accessToken: string;
  expiresAt: Date;
}): AccessTokenResponse {
  return {
    accessToken: issued.accessToken,
    expiresAt: issued.expiresAt.toISOString(),
  };
}
