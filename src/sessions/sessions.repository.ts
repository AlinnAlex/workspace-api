import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export interface NewSession {
  tokenHash: string;
  userId: string;
  expiresAt: Date;
}

/** What a token stands for. */
export interface Session {
  userId: string;
  expiresAt: Date;
}

/** The only class that reads and writes the sessions table. */
@Injectable()
export class SessionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: NewSession): Promise<void> {
    await this.prisma.session.create({ data });
  }

  /** Null if no session has this hash. It may have expired: look at expiresAt. */
  async findByTokenHash(tokenHash: string): Promise<Session | null> {
    return this.prisma.session.findUnique({
      where: { tokenHash },
      select: { userId: true, expiresAt: true },
    });
  }
}
