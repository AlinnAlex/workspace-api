import { Injectable } from '@nestjs/common';
import { ConflictError } from '../common/errors.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Organization, Plan } from './organization.js';

export interface NewOrganization {
  name: string;
  slug: string;
  timezone?: string;
  description?: string | null;
}

/** The fields a use case may change. The slug isn't one: it never changes. */
export interface OrganizationChanges {
  name?: string;
  plan?: Plan;
  operatorNote?: string | null;
  description?: string | null
  timezone?: string
}

/**
 * The only class that reads and writes the organizations table. It speaks
 * Prisma below and the app's own types and errors above, so nothing above it
 * knows Prisma's API or its error codes.
 */
@Injectable()
export class OrganizationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findBySlug(slug: string): Promise<Organization | null> {
    return this.prisma.organization.findUnique({ where: { slug } });
  }

  /** Inserts the organization. Throws ConflictError if the slug is taken. */
  async create(data: NewOrganization): Promise<Organization> {
    try {
      // `return await`, not `return`: the catch below only sees the error if
      // the promise is awaited inside the try.
      return await this.prisma.organization.create({ data });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictError(`slug "${data.slug}" is already taken`);
      }
      throw error;
    }
  }

  /** Changes the given fields. Returns null if no organization has this slug. */
  async update(
    slug: string,
    changes: OrganizationChanges,
  ): Promise<Organization | null> {
    const [updated] = await this.prisma.organization.updateManyAndReturn({
      where: { slug },
      data: changes,
    });
    return updated ?? null;
  }
}

// P2002 is Prisma's code for "a unique constraint refused this row". This file
// is the only place in the app that knows it.
function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
