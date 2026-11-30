import { Prisma } from '../generated/prisma/client.js';
import { connectionFailure } from './connection-failure.js';

// Errors shaped like the ones Prisma 7 throws through the pg driver adapter
// (checked against the real ones on 7.10.1): the driver's own error sits in
// `meta.driverAdapterError`, and its `cause.kind` says what happened.
function prismaError(code: string, cause: object): Error {
  return new Prisma.PrismaClientKnownRequestError('Invalid invocation', {
    code,
    clientVersion: '7.10.1',
    meta: { driverAdapterError: new Error('driver error', { cause }) },
  });
}

describe('connectionFailure', () => {
  it('names a failure to reach the database', () => {
    const error = prismaError('P1001', {
      kind: 'DatabaseNotReachable',
      host: '127.0.0.1',
      port: 5433,
    });

    expect(connectionFailure(error)).toBe('DatabaseNotReachable');
  });

  it('names a connection that dropped', () => {
    expect(
      connectionFailure(prismaError('P2010', { kind: 'ConnectionClosed' })),
    ).toBe('ConnectionClosed');
  });

  it('ignores a query Postgres refused, such as a syntax error', () => {
    // The same class and code as an unreachable database: only the kind
    // tells them apart.
    const error = prismaError('P2010', {
      kind: 'postgres',
      code: '42601',
      message: 'syntax error at or near "SELEC"',
    });

    expect(connectionFailure(error)).toBeUndefined();
  });

  it('ignores a Prisma error without a driver error', () => {
    const error = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint',
      {
        code: 'P2002',
        clientVersion: '7.10.1',
      },
    );

    expect(connectionFailure(error)).toBeUndefined();
  });

  it('ignores errors that have nothing to do with Prisma', () => {
    expect(
      connectionFailure(
        new TypeError("Cannot read properties of undefined (reading 'ping')"),
      ),
    ).toBeUndefined();
    expect(connectionFailure('connection refused')).toBeUndefined();
  });
});
