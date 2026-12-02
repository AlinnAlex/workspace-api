import { randomUUID } from 'node:crypto';
import {
  ConflictError,
  InvalidInputError,
  NotFoundError,
} from '../common/errors.js';
import type { Organization } from './organization.js';
import type {
  NewOrganization,
  OrganizationChanges,
  OrganizationsRepository,
} from './organizations.repository.js';
import { OrganizationsService } from './organizations.service.js';

/** Every public method of the real repository, with the same signatures. */
type RepositoryShape = Pick<
  OrganizationsRepository,
  keyof OrganizationsRepository
>;

/**
 * A fake: the repository's behavior, with a Map where the real one has a
 * table. It keeps the real one's promises, because the service relies on
 * them: a taken slug throws ConflictError, an unknown slug gives null, and a
 * change left undefined leaves the field as it was.
 */
class InMemoryOrganizationsRepository implements RepositoryShape {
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
    };
    this.organizations.set(slug, updated);
    return Promise.resolve(updated);
  }
}

// No Nest and no database: the service gets its repository through the
// constructor (lesson 2), so the test hands it the fake.
describe('OrganizationsService', () => {
  let service: OrganizationsService;

  beforeEach(() => {
    const repository: RepositoryShape = new InMemoryOrganizationsRepository();
    // The constructor asks for the class, whose private `prisma` field no
    // fake has. RepositoryShape has checked everything the service can call;
    // this cast only waives that field.
    service = new OrganizationsService(repository as OrganizationsRepository);
  });

  describe('create', () => {
    it('creates an organization on the free plan', async () => {
      await service.create({ name: 'Acme Corp', slug: 'acme' });

      await expect(service.findBySlug('acme')).resolves.toMatchObject({
        name: 'Acme Corp',
        slug: 'acme',
        plan: 'free',
      });
    });

    it('drops spaces at either end of the name', async () => {
      const created = await service.create({ name: '  Acme Corp  ' });

      expect(created.name).toBe('Acme Corp');
    });

    it('derives the slug from the name when none is given', async () => {
      const created = await service.create({ name: 'Școala Mea' });

      expect(created.slug).toBe('scoala-mea');
    });

    it('refuses an empty name, and says why', async () => {
      const creating = service.create({ name: '   ', slug: 'acme' });

      await expect(creating).rejects.toThrow(InvalidInputError);
      await expect(creating).rejects.toMatchObject({
        field: 'name',
        code: 'blank',
      });
    });

    it('refuses a reserved slug', async () => {
      await expect(
        service.create({ name: 'Admin', slug: 'admin' }),
      ).rejects.toMatchObject({ field: 'slug', code: 'reserved' });
    });

    it('refuses a slug that is taken, and keeps the first organization', async () => {
      await service.create({ name: 'Acme Corp', slug: 'acme' });

      await expect(
        service.create({ name: 'Another Acme', slug: 'acme' }),
      ).rejects.toThrow(ConflictError);
      await expect(service.findBySlug('acme')).resolves.toMatchObject({
        name: 'Acme Corp',
      });
    });
  });

  describe('findBySlug', () => {
    it('throws NotFoundError for a slug nobody has', async () => {
      await expect(service.findBySlug('nope')).rejects.toThrow(NotFoundError);
    });
  });

  describe('rename', () => {
    it('renames the organization, dropping spaces at either end', async () => {
      await service.create({ name: 'Acme Corp', slug: 'acme' });

      await service.rename('acme', '  Acme Inc  ');

      await expect(service.findBySlug('acme')).resolves.toMatchObject({
        name: 'Acme Inc',
        slug: 'acme',
      });
    });

    it('refuses an empty name, and keeps the old one', async () => {
      await service.create({ name: 'Acme Corp', slug: 'acme' });

      await expect(service.rename('acme', '   ')).rejects.toMatchObject({
        field: 'name',
        code: 'blank',
      });
      await expect(service.findBySlug('acme')).resolves.toMatchObject({
        name: 'Acme Corp',
      });
    });

    it('throws NotFoundError for a slug nobody has', async () => {
      await expect(service.rename('nope', 'Acme Inc')).rejects.toThrow(
        NotFoundError,
      );
    });
  });

  describe('setOperatorNote', () => {
    it('keeps the note without spaces at either end', async () => {
      await service.create({ name: 'Acme Corp', slug: 'acme' });

      await service.setOperatorNote('acme', '  Renewal call on Friday.  ');

      await expect(service.findBySlug('acme')).resolves.toMatchObject({
        operatorNote: 'Renewal call on Friday.',
      });
    });

    it('removes the note when the text is empty', async () => {
      await service.create({ name: 'Acme Corp', slug: 'acme' });
      await service.setOperatorNote('acme', 'Renewal call on Friday.');

      await service.setOperatorNote('acme', '   ');

      await expect(service.findBySlug('acme')).resolves.toMatchObject({
        operatorNote: null,
      });
    });
  });

  describe('setPlan', () => {
    it('changes the plan and nothing else', async () => {
      await service.create({ name: 'Acme Corp', slug: 'acme' });

      await service.setPlan('acme', 'team');

      await expect(service.findBySlug('acme')).resolves.toMatchObject({
        name: 'Acme Corp',
        plan: 'team',
      });
    });

    it('throws NotFoundError for a slug nobody has', async () => {
      await expect(service.setPlan('nope', 'team')).rejects.toThrow(
        NotFoundError,
      );
    });
  });
});