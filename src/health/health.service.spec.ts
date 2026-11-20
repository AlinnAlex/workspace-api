import { HealthService } from './health.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';

// No Nest, no database: HealthService gets its dependency through the
// constructor, so a test can hand it anything with the same shape.
describe('HealthService', () => {
  it('reports the database as down when the ping fails', async () => {
    const prisma = {
      ping: () => Promise.reject(new Error('connection refused')),
    } as unknown as PrismaService;
    const health = new HealthService(prisma);

    await expect(health.check()).resolves.toEqual({
      status: 'error',
      database: 'down',
    });
  });

  it('reports the database as up when the ping succeeds', async () => {
    const prisma = {
      ping: () => Promise.resolve(),
    } as unknown as PrismaService;
    const health = new HealthService(prisma);

    await expect(health.check()).resolves.toEqual({
      status: 'ok',
      database: 'up',
    });
  });
});
