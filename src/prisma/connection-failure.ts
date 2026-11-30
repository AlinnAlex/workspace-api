import { Prisma } from '../generated/prisma/client.js';

// The driver's names for "couldn't talk to Postgres", as opposed to "Postgres
// refused this query". These are outages. Everything else is a question of
// what we asked, and a wrong question is a bug.
const CONNECTION_FAILURES = new Set([
  'DatabaseNotReachable', // nothing answers at the database's address
  'ConnectionClosed', // the connection dropped while in use
  'SocketTimeout',
  'TooManyConnections', // Postgres is full
]);

/**
 * The kind of connection failure behind an error, such as
 * "DatabaseNotReachable", or undefined if the error is anything else: a query
 * Postgres refused, or a bug in our code.
 */
export function connectionFailure(error: unknown): string | undefined {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
    return undefined;
  }
  // The class and code don't tell an outage from a typo in the SQL: both can
  // be P2010. The driver's own error, which Prisma keeps in `meta`, does.
  const driverError = error.meta?.['driverAdapterError'];
  if (!(driverError instanceof Error)) {
    return undefined;
  }
  const cause = driverError.cause;
  const kind =
    typeof cause === 'object' && cause !== null && 'kind' in cause
      ? cause.kind
      : undefined;
  return typeof kind === 'string' && CONNECTION_FAILURES.has(kind)
    ? kind
    : undefined;
}