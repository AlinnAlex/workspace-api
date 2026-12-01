import { Injectable } from '@nestjs/common';
import { InvalidInputError, NotFoundError } from '../common/errors.js';
import type { Organization, Plan } from './organization.js';
import { OrganizationsRepository } from './organizations.repository.js';
import { checkSlug, deriveSlug } from './slug.js';

export interface CreateOrganizationInput {
  name: string;
  /** Derived from the name when left out. */
  slug?: string;
}

const MAX_NAME_LENGTH = 100;

/**
 * What the product does with organizations, one method per use case. It
 * holds the rules and doesn't know who is calling: an HTTP controller and a
 * CLI command call the same methods.
 */
@Injectable()
export class OrganizationsService {
  constructor(private readonly repository: OrganizationsRepository) { }

  /** Throws InvalidInputError if a rule is broken, ConflictError if the slug is taken. */
  async create(input: CreateOrganizationInput): Promise<Organization> {
    const name = checkName(input.name);
    const slug = input.slug ?? deriveSlug(name);
    checkSlug(slug);

    // No "is the slug free?" lookup first: the unique constraint answers that,
    // and the repository turns its answer into a ConflictError.
    return this.repository.create({ name, slug });
  }

  /** Throws NotFoundError if no organization has this slug. */
  async findBySlug(slug: string): Promise<Organization> {
    const organization = await this.repository.findBySlug(slug);
    if (organization === null) {
      throw notFound(slug);
    }
    return organization;
  }

  /**
   * Gives the organization a new name. The slug stays as it was, so links to
   * the organization keep working.
   *
   * Throws InvalidInputError if the name breaks a rule, NotFoundError if no
   * organization has this slug.
   */
  async rename(slug: string, newName: string): Promise<Organization> {
    const name = checkName(newName);
    const organization = await this.repository.update(slug, { name });
    if (organization === null) {
      throw notFound(slug);
    }
    return organization;
  }

    /**
   * Replaces the operator's note on the organization. An empty note (only
   * spaces, or nothing) removes it.
   *
   * Throws NotFoundError if no organization has this slug.
   */
  async setOperatorNote(slug: string, note: string): Promise<Organization> {
    const trimmed = note.trim();
    const organization = await this.repository.update(slug, {
      operatorNote: trimmed === '' ? null : trimmed,
    });
    if (organization === null) {
      throw notFound(slug);
    }
    return organization;
  }

  /** Throws NotFoundError if no organization has this slug. */
  async setPlan(slug: string, plan: Plan): Promise<Organization> {
    const organization = await this.repository.update(slug, { plan });
    if (organization === null) {
      throw notFound(slug);
    }
    return organization;
  }
}

/** The name rule, the same for a new organization and a renamed one. */
function checkName(name: string): string {
  const trimmed = name.trim();
  const message = `name must be 1 to ${MAX_NAME_LENGTH} characters`;
  if (trimmed.length === 0) {
    throw new InvalidInputError(message, 'name', 'blank');
  }
  if (trimmed.length > MAX_NAME_LENGTH) {
    throw new InvalidInputError(message, 'name', 'too_long');
  }
  return trimmed;
}

function notFound(slug: string): NotFoundError {
  return new NotFoundError(`organization "${slug}" not found`);
}
