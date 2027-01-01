import argon2 from 'argon2';
import { InvalidInputError } from '../common/errors.js';

const MIN_PASSWORD_LENGTH = 12;
const MAX_PASSWORD_LENGTH = 128;

// What one guess costs, us and anybody who steals the table. RFC 9106's
// recommendation for a server that can't spend gigabytes on a sign-in. Each
// hash carries the values it was made with, so raising these later doesn't
// lock anybody out.
const COST = {
  memoryCost: 64 * 1024, // in KiB, so 64 MiB
  timeCost: 3, // passes over that memory
  parallelism: 4, // threads
};

/** The password rule: long enough, and nothing about which characters. */
export function checkPassword(password: string): void {
  const message = `password must be ${MIN_PASSWORD_LENGTH} to ${MAX_PASSWORD_LENGTH} characters`;
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new InvalidInputError(message, 'password', 'too_short');
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    throw new InvalidInputError(message, 'password', 'too_long');
  }
}

/** The text to store: Argon2id's name, its cost, a random salt and the hash. */
export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, { type: argon2.argon2id, ...COST });
}

/** Whether this is the password the hash was made from. */
export async function passwordMatches(
  hash: string,
  password: string,
): Promise<boolean> {
  return argon2.verify(hash, password);
}
