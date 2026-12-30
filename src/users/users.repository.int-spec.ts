import { inject } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { usersRepositoryContract } from './users.repository.contract.js';
import { UsersRepository } from './users.repository.js';

// The real repository against a real Postgres, built by the migrations.
describe('UsersRepository', () => {
  const prisma = new PrismaService(inject('databaseUrl'));

  afterAll(async () => {
    await prisma.$disconnect();
  });

  usersRepositoryContract(async () => {
    await prisma.$executeRaw`TRUNCATE users`;
    return new UsersRepository(prisma);
  });
});
