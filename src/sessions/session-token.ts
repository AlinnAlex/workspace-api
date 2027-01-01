import { createHash, randomBytes } from 'node:crypto';

/** A new token: 32 random bytes, written as 43 letters, digits, "-" and "_". */
export function newSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

/**
 * What the table keeps of a token: enough to recognise it, useless to send.
 *
 * Fast on purpose, unlike a password's hash. A password has to be protected
 * from guessing; nobody can guess 32 random bytes. And without a salt, the
 * same token always gives the same hash, so we can look a session up by it.
 */
export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

