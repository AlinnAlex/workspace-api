import { Prisma } from '../generated/prisma/client.js';

/**
 * Whether Postgres refused a row because a unique column already has that
 * value: a taken slug, an email that has an account. P2002 is Prisma's code
 * for it, and this is the only file that knows it.
 */
export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
