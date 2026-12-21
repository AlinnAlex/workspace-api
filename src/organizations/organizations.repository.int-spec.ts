import { inject } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { OrganizationsRepository } from './organizations.repository.js';
import { organizationsRepositoryContract } from './organizations.repository.contracts.js';

// The real repository, with the real Prisma, against a real Postgres built by
// the migrations (test/global-setup.ts). It must keep the same promises as
// the fake the service tests use.
describe('OrganizationsRepository', () => {
  const prisma = new PrismaService(inject('databaseUrl'));

  afterAll(async () => {
    await prisma.$disconnect();
  });

    organizationsRepositoryContract(async () => {
    // The database outlives a test, so empty it before each one: every test
    // starts from no organizations, as it would with a new fake.
    await prisma.$executeRaw`TRUNCATE organizations`;
    return new OrganizationsRepository(prisma);
  });
});
