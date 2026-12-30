import { Injectable } from '@nestjs/common';
import { InvalidInputError, NotFoundError } from '../common/errors.js';
import type { Organization, Plan } from './organization.js';
import { OrganizationsRepository } from './organizations.repository.js';
import { checkSlug, deriveSlug } from './slug.js';
import { time } from 'node:console';

export interface CreateOrganizationInput {
  name: string;
  /** Derived from the name when left out. */
  slug?: string;
  description?: string | null;
  timezone?: string
}

export interface UpdateOrganizationInput {
  name?: string;
  description?: string | null;
  timezone?: string
}

const MAX_NAME_LENGTH = 100;
const MAX_DESCRIPTION_LENGTH = 500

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
    const description = checkDescription(input.description)
    const timezone = checkTimezone(input.timezone)
    const slug = input.slug ?? deriveSlug(name);
    checkSlug(slug);

    // No "is the slug free?" lookup first: the unique constraint answers that,
    // and the repository turns its answer into a ConflictError.
    return this.repository.create({ name, slug, description, timezone });
  }

  /** Throws NotFoundError if no organization has this slug. */
  async findBySlug(slug: string): Promise<Organization> {
    const organization = await this.repository.findBySlug(slug);
    if (organization === null) {
      throw notFound(slug);
    }
    return organization;
  }

  async update(slug: string, input: UpdateOrganizationInput): Promise<Organization> {
    if (Object.keys(input).length === 0) {
      throw new InvalidInputError("Object cannot be empty")
    }

    const name = input.name !== undefined ? checkName(input.name) : undefined
    const description = input.description !== undefined ? checkDescription(input.description) : undefined
    const timezone = input.timezone !== undefined ? checkTimezone(input.timezone) : undefined

    const updateObject = {
      name,
      description,
      timezone
    }

    const organization = await this.repository.update(slug, updateObject);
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

function checkDescription(description: string | null | undefined): string | null {
  if (description) {
    const trimmed = description.trim();
    const message = `description must be 1 to ${MAX_DESCRIPTION_LENGTH} characters`;
    if (trimmed.length === 0) {
      return null
    }
    if (trimmed.length > MAX_DESCRIPTION_LENGTH) {
      throw new InvalidInputError(message, 'description', 'too_long');
    }
    return trimmed;
  }

  return null;
}

function checkTimezone(timeZone?: string): string | undefined {
  try {
    const formatter = new Intl.DateTimeFormat(undefined, { timeZone: timeZone });
    const resolvedZone = formatter.resolvedOptions().timeZone;

    if (/^[+-]/.test(resolvedZone)) {
      throw new RangeError(`Offset time zones are not allowed: ${timeZone}`);
    }
    return timeZone
  } catch (error) {
    if (!(error instanceof RangeError)) {
      throw error;
    }
    throw new InvalidInputError(
      `Invalid time zone: ${timeZone}`,
      'timezone',
      'invalid_format'
    )
  }
}

function notFound(slug: string): NotFoundError {
  return new NotFoundError(`organization "${slug}" not found`);
}
