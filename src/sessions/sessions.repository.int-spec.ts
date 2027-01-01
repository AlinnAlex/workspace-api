import { inject } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { UsersRepository } from '../users/users.repository.js';
import { sessionsRepositoryContract } from './sessions.repository.contract.js';
import { SessionsRepository } from './sessions.repository.js';

// The real repository against a real Postgres, built by the migrations.
describe('SessionsRepository', () => {
  const prisma = new PrismaService(inject('databaseUrl'));
  const repository = new SessionsRepository(prisma);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function emptyTablesAndDana() {
    // CASCADE empties the tables that point at users too: sessions.
    await prisma.$executeRaw`TRUNCATE users CASCADE`;
    const { id } = await new UsersRepository(prisma).create({
      email: 'dana@example.com',
      displayName: 'Dana',
      passwordHash: 'the hash of a password',
    });
    return { repository, userId: id };
  }

  sessionsRepositoryContract(emptyTablesAndDana);

  // Only the real table can promise this, so it isn't in the contract.
  it("deletes a user's sessions with the user", async () => {
    const { userId } = await emptyTablesAndDana();
    await repository.create({
      tokenHash: 'hash one',
      userId,
      expiresAt: new Date('2030-01-31T12:00:00.000Z'),
    });

    await prisma.user.delete({ where: { id: userId } });

    await expect(repository.findByTokenHash('hash one')).resolves.toBeNull();
  });
});
