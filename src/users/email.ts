import { InvalidInputError } from '../common/errors.js';

/** The longest address mail servers accept. */
const MAX_EMAIL_LENGTH = 254;

/**
 * The address as we store and compare it: no spaces at either end, lower case.
 * "Dana@Example.com" and "dana@example.com" are one mailbox, so they must be
 * one account.
 *
 * Checks only that it looks like an address. Whether it exists, and belongs to
 * this person, only an email sent to it can tell.
 */
export function checkEmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  // Length first: the pattern then never runs on a very long text.
  if (normalized.length > MAX_EMAIL_LENGTH) {
    throw new InvalidInputError(
      `email must be at most ${MAX_EMAIL_LENGTH} characters`,
      'email',
      'too_long',
    );
  }
  if (!/^[^\s@]+@[^\s@]+$/.test(normalized)) {
    throw new InvalidInputError(
      'email must be an address, such as "dana@example.com"',
      'email',
      'invalid_format',
    );
  }
  return normalized;
}
