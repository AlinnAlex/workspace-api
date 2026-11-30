import { Injectable, Logger } from '@nestjs/common';
import { connectionFailure } from '../prisma/connection-failure.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface HealthReport {
  status: 'ok' | 'error';
  database: 'up' | 'down';
}

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(private readonly prisma: PrismaService) {}

  async check(): Promise<HealthReport> {
    try {
      await this.prisma.ping();
      return { status: 'ok', database: 'up' };
    } catch (error) {
      const failure = connectionFailure(error);
      if (failure === undefined) {
        // Not an outage but a bug, such as a typo in the SQL. Calling it
        // "database down" would send people to look at the wrong thing, so
        // let it reach the filter: a 500, logged with its stack.
        throw error;
      }
      // The database can't be reached: an expected answer for a health
      // check. Report it, and say in our own log what kind of failure it was.
      this.logger.warn('database unreachable', { failure });
      return { status: 'error', database: 'down' };
    }
  }
}