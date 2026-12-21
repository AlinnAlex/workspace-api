import { Prisma } from '../generated/prisma/client.js';
import { HealthService } from './health.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';

// No Nest, no database: HealthService gets its dependency through the
// constructor, so a test can hand it anything with the same shape.
describe('HealthService', () => {
  function serviceWhosePing(ping: () => Promise<void>): HealthService {
    // Typed against the real class, so a change to ping() breaks this test.
    // The cast only waives the members HealthService never calls.
    const prisma: Pick<PrismaService, 'ping'> = { ping };
    return new HealthService(prisma as PrismaService);
  }

  it('reports the database as up when the ping succeeds', async () => {
    const health = serviceWhosePing(() => Promise.resolve());

    await expect(health.check()).resolves.toEqual({
      status: 'ok',
      database: 'up',
    });
  });

  it('reports the database as down when it cannot be reached', async () => {
    // Shaped like the error Prisma 7 throws when nothing answers at the
    // database's address (see src/prisma/connection-failure.spec.ts).
    const unreachable = new Prisma.PrismaClientKnownRequestError(
      "Can't reach database server at 127.0.0.1:5433",
      {
        code: 'P2010',
        clientVersion: '7.10.1',
        meta: {
          driverAdapterError: new Error('driver error', {
            cause: { kind: 'DatabaseNotReachable' },
          }),
        },
      },
    );
    const health = serviceWhosePing(() => Promise.reject(unreachable));

    await expect(health.check()).resolves.toEqual({
      status: 'error',
      database: 'down',
    });
  });

  it('lets a bug through instead of calling it an outage', async () => {
    // What a programming mistake looks like: nothing to do with the database.
    const bug = new TypeError(
      "Cannot read properties of undefined (reading '$queryRaw')",
    );
    const health = serviceWhosePing(() => Promise.reject(bug));

    await expect(health.check()).rejects.toBe(bug);
  });
});
