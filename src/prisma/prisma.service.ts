import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import { DATABASE_URL } from './prisma.constants.js';

/**
 * The app's database client. Nest creates one instance and hands it to every
 * class that asks for it, so the whole app shares one connection pool.
 */
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

  // The URL is a dependency like any other: PrismaService asks for it and
  // doesn't care where it comes from.
  constructor(@Inject(DATABASE_URL) databaseUrl: string) {
    // Prisma 7 talks to Postgres through a driver adapter: here `pg`, the
    // usual Node driver, which also owns the connection pool.
    const adapter = new PrismaPg({ connectionString: databaseUrl });
    // Print every SQL statement Prisma sends, so the SQL is never a mystery.
    super({ adapter, log: ['query'] });
  }

  /** Runs the cheapest statement Postgres can answer. Throws if it can't. */
  async ping(): Promise<void> {
    await this.$queryRaw`SELECT 1`;
  }

  // Say at startup whether the database answers. The app starts either way:
  // while it's down, GET /health answers 503.
  async onModuleInit(): Promise<void> {
    try {
      await this.ping();
      this.logger.log('database reachable');
    } catch {
      this.logger.warn('database not reachable at startup');
    }
  }

  // Close the pool when the app shuts down, so Postgres isn't left holding
  // connections nobody will use.
  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
