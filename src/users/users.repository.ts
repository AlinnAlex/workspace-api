import { Injectable } from '@nestjs/common';
import { ConflictError } from '../common/errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { isUniqueViolation } from '../prisma/unique-violation.js';
import type { User } from './user.js';

export interface NewUser {
  email: string;
  displayName: string;
  passwordHash: string;
}

/** What it takes to check someone's password. */
export interface Credentials {
  userId: string;
  passwordHash: string;
}

/** The only class that reads and writes the users table. */
@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Throws ConflictError if the email already has an account. */
  async create(data: NewUser): Promise<User> {
    try {
      return await this.prisma.user.create({
        data,
        // The hash goes in and doesn't come back out.
        omit: { passwordHash: true },
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictError('this email already has an account');
      }
      throw error;
    }
  }

  /** The one way to get a password hash out. Null if the email has no account. */
  async findCredentials(email: string): Promise<Credentials | null> {
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, passwordHash: true },
    });
    return user && { userId: user.id, passwordHash: user.passwordHash };
  }

    /** Null if no user has this ID. */
  async findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({
      where: { id },
      omit: { passwordHash: true },
    });
  }
}
