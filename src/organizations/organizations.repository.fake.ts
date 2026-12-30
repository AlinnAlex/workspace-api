import { randomUUID } from 'node:crypto';
import { ConflictError } from '../common/errors.js';
import type { Organization } from './organization.js';
import type {
  NewOrganization,
  OrganizationChanges,
  OrganizationsRepository,
} from './organizations.repository.js';

/** Every public method of the real repository, with the same signatures. */
export type OrganizationsRepositoryShape = Pick<
  OrganizationsRepository,
  keyof OrganizationsRepository
>;

/**
 * A fake for tests: the repository's behavior, with a Map where the real one
 * has a table. organizations.repository.contract.ts lists the promises both
 * keep, and runs against each of them.
 */
export class InMemoryOrganizationsRepository implements OrganizationsRepositoryShape {
  private readonly organizations = new Map<string, Organization>();

  findBySlug(slug: string): Promise<Organization | null> {
    return Promise.resolve(this.organizations.get(slug) ?? null);
  }

  create(data: NewOrganization): Promise<Organization> {
    if (this.organizations.has(data.slug)) {
      return Promise.reject(
        new ConflictError(`slug "${data.slug}" is already taken`),
      );
    }
    const organization: Organization = {
      id: randomUUID(),
      name: data.name,
      slug: data.slug,
      plan: 'free',
      createdAt: new Date(),
      operatorNote: null,
      description: data.description ?? null,
      timezone: data.timezone ?? 'UTC'
    };
    this.organizations.set(organization.slug, organization);
    return Promise.resolve(organization);
  }

  update(
    slug: string,
    changes: OrganizationChanges,
  ): Promise<Organization | null> {
    const current = this.organizations.get(slug);
    if (current === undefined) {
      return Promise.resolve(null);
    }
    const updated: Organization = {
      ...current,
      name: changes.name ?? current.name,
      plan: changes.plan ?? current.plan,
      // null is a value here (no note), so only undefined means "unchanged".
      operatorNote:
        changes.operatorNote === undefined
          ? current.operatorNote
          : changes.operatorNote,
      description:
        changes.description === undefined
          ? current.description
          : changes.description,
      timezone: changes.timezone ?? current.timezone,
    };
    this.organizations.set(slug, updated);
    return Promise.resolve(updated);
  }
}