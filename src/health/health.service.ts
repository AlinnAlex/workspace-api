import { Injectable, Logger } from '@nestjs/common';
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
      await this.prisma.$queryRaw`SELECT 1`;
      return { status: 'ok', database: 'up' };
    } catch (err) {
      // A database that can't be reached is an expected answer for a health
      // check, not a bug: report it, and keep the details in our own log.
      const reason = err instanceof Error ? err.message : String(err);
      this.logger.warn(
        `database check failed: ${reason.replace(/\s+/g, ' ').trim()}`,
      );
      return { status: 'error', database: 'down' };
    }
  }
}

