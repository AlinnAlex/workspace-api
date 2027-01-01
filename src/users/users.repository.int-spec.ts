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
    // CASCADE empties the tables that point at users too.
    await prisma.$executeRaw`TRUNCATE users CASCADE`;
    return new UsersRepository(prisma);
  });
});
