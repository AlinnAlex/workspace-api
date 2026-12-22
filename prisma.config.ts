// Configuration for the Prisma CLI (generate, migrate, studio). The running
// app doesn't read this file: PrismaService gets its URL on its own.
import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

// Prisma 7 no longer reads .env by itself.
if (existsSync('.env')) process.loadEnvFile('.env');

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations', seed: 'node prisma/seed.ts' },
  // Not Prisma's env() helper, which throws when the variable is missing. Every
  // command reads this file, also the ones that need no database: npm ci runs
  // `prisma generate`, and a clean clone has no .env. A command that does need
  // the URL, such as `migrate deploy`, says so itself.
  datasource: { url: process.env.DATABASE_URL },
});
