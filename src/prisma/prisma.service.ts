import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type Prisma } from '../generated/prisma/client.js';
import { DATABASE_URL } from './prisma.constants.js';
import { connectionFailure } from './connection-failure.js';

/**
 * The app's database client. Nest creates one instance and hands it to every
 * class that asks for it, so the whole app shares one connection pool.
 */
@Injectable()
// The type argument tells TypeScript the client emits 'query' events, so
// that $on('query', ...) below type-checks.
export class PrismaService
  extends PrismaClient<
    Prisma.PrismaClientOptions & { log: [{ emit: 'event'; level: 'query' }] }
  >
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

  // The URL is a dependency like any other: PrismaService asks for it and
  // doesn't care where it comes from.
  constructor(@Inject(DATABASE_URL) databaseUrl: string) {
    // Prisma 7 talks to Postgres through a driver adapter: here `pg`, the
    // usual Node driver, which also owns the connection pool.
    const adapter = new PrismaPg({ connectionString: databaseUrl });
    // Hand every SQL statement Prisma sends to us as an event, instead of
    // letting Prisma print it to the terminal itself.
    super({ adapter, log: [{ emit: 'event', level: 'query' }] });

    // Log it through Nest's logger, at debug level (LOG_LEVEL=debug shows it),
    // so it comes out in the same format as every other line. The statement
    // only: the parameters can hold personal data and secrets.
    this.$on('query', (event) => {
      this.logger.debug(event.query, {
        durationMs: Math.round(event.duration),
      });
    });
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
    } catch (error) {
      const failure = connectionFailure(error);
      if (failure === undefined) {
        throw error;
      }
      this.logger.warn('database not reachable at startup', { failure });
    }
  }

  // Close the pool when the app shuts down, so Postgres isn't left holding
  // connections nobody will use.
  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
