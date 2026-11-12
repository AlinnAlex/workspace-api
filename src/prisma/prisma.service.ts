import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

/**
 * The app's database client. Nest creates one instance and hands it to every
 * class that asks for it, so the whole app shares one connection pool.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor() {
    // Prisma 7 talks to Postgres through a driver adapter: here `pg`, the
    // usual Node driver, which also owns the connection pool.
    const adapter = new PrismaPg({
      connectionString: process.env.DATABASE_URL,
    });
    // Print every SQL statement Prisma sends, so the SQL is never a mystery.
    super({ adapter, log: ['query'] });
  }

  // Close the pool when the app shuts down, so Postgres isn't left holding
  // connections nobody will use.
  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
