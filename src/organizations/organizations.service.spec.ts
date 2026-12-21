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
import { InMemoryOrganizationsRepository, OrganizationsRepositoryShape } from './organizations.repository.fake.js';

// No Nest and no database: the service gets its repository through the
// constructor (lesson 2), so the test hands it the fake.
describe('OrganizationsService', () => {
  let service: OrganizationsService;

  beforeEach(() => {
    const repository: OrganizationsRepositoryShape = new InMemoryOrganizationsRepository();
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