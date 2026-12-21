import {
  ConflictError,
  InvalidInputError,
  NotFoundError,
} from '../common/errors.js';
import type { OrganizationsRepository } from './organizations.repository.js';
import {
  InMemoryOrganizationsRepository,
  type OrganizationsRepositoryShape,
} from './organizations.repository.fake.js';
import { OrganizationsService } from './organizations.service.js';
import { aNewOrganization } from './organizations.builder.js';

// No Nest and no database: the service gets its repository through the
// constructor (lesson 2), so the test hands it the fake.
//
// Each test states the values it is about. The rest come from
// aNewOrganization(), valid, so that only the stated value can break a rule.
describe('OrganizationsService', () => {
  let service: OrganizationsService;

  beforeEach(() => {
    const repository: OrganizationsRepositoryShape =
      new InMemoryOrganizationsRepository();
    // The constructor asks for the class, whose private `prisma` field no
    // fake has. The type above has checked everything the service can call;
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
      const created = await service.create(
        aNewOrganization({ name: '  Acme Corp  ' }),
      );

      expect(created.name).toBe('Acme Corp');
    });

    it('derives the slug from the name when none is given', async () => {
      const created = await service.create({ name: 'Școala Mea' });

      expect(created.slug).toBe('scoala-mea');
    });

    it('refuses a reserved slug', async () => {
      await expect(
        service.create(aNewOrganization({ slug: 'admin' })),
      ).rejects.toMatchObject({ field: 'slug', code: 'reserved' });
    });

    it('refuses a slug that is taken, and keeps the first organization', async () => {
      const first = await service.create(aNewOrganization());

      await expect(
        service.create(aNewOrganization({ slug: first.slug })),
      ).rejects.toThrow(ConflictError);
      await expect(service.findBySlug(first.slug)).resolves.toEqual(first);
    });

  });

  // SPEC section 5: a name is 1 to 100 characters, spaces at either end
  // dropped. Each test changes the name and nothing else.
  describe('the length of a name', () => {
    it('accepts a name of 1 character', async () => {
      const created = await service.create(aNewOrganization({ name: 'X' }));

      expect(created.name).toBe('X');
    });

    it('accepts a name of 100 characters', async () => {
      const name = 'x'.repeat(100);

      const created = await service.create(aNewOrganization({ name }));

      expect(created.name).toBe(name);
    });

    it('refuses a name of 101 characters, and says why', async () => {
      const creating = service.create(
        aNewOrganization({ name: 'x'.repeat(101) }),
      );

      await expect(creating).rejects.toThrow(InvalidInputError);
      await expect(creating).rejects.toMatchObject({
        field: 'name',
        code: 'too_long',
      });
    });

    it('refuses a name of only spaces, and says why', async () => {
      const creating = service.create(aNewOrganization({ name: '   ' }));

      await expect(creating).rejects.toThrow(InvalidInputError);
      await expect(creating).rejects.toMatchObject({
        field: 'name',
        code: 'blank',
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
      const org = await service.create(aNewOrganization());

      await service.rename(org.slug, '  Acme Inc  ');

      await expect(service.findBySlug(org.slug)).resolves.toMatchObject({
        name: 'Acme Inc',
        slug: org.slug,
      });
    });

    it('refuses an empty name, and keeps the old one', async () => {
      const org = await service.create(aNewOrganization());

      await expect(service.rename(org.slug, '   ')).rejects.toMatchObject({
        field: 'name',
        code: 'blank',
      });
      await expect(service.findBySlug(org.slug)).resolves.toEqual(org);
    });


    it('throws NotFoundError for a slug nobody has', async () => {
      await expect(service.rename('nope', 'Acme Inc')).rejects.toThrow(
        NotFoundError,
      );
    });
  });

  describe('setOperatorNote', () => {
    it('keeps the note without spaces at either end', async () => {
      const org = await service.create(aNewOrganization());

      await service.setOperatorNote(org.slug, '  Renewal call on Friday.  ');

      await expect(service.findBySlug(org.slug)).resolves.toMatchObject({
        operatorNote: 'Renewal call on Friday.',
      });
    });

    it('removes the note when the text is empty', async () => {
      const org = await service.create(aNewOrganization());
      await service.setOperatorNote(org.slug, 'Renewal call on Friday.');

      await service.setOperatorNote(org.slug, '   ');

      await expect(service.findBySlug(org.slug)).resolves.toMatchObject({
        operatorNote: null,
      });
    });
  });

  describe('setPlan', () => {
    it('changes the plan and nothing else', async () => {
      const org = await service.create(aNewOrganization());

      await service.setPlan(org.slug, 'team');

      await expect(service.findBySlug(org.slug)).resolves.toEqual({
        ...org,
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
