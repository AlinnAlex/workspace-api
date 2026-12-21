import { ConflictError } from '../common/errors.js';
import type { OrganizationsRepositoryShape } from './organizations.repository.fake.js';

/**
 * What every organizations repository promises, the real one and the fake
 * alike. The service relies on these promises, and its unit tests run with
 * the fake, so the fake must keep them as exactly as the real one does.
 *
 * Call it inside a describe(). `emptyRepository` is called before each test
 * and must give a repository with no organizations in it.
 */
export function organizationsRepositoryContract(
  emptyRepository: () => Promise<OrganizationsRepositoryShape>,
): void {
  let repository: OrganizationsRepositoryShape;

  beforeEach(async () => {
    repository = await emptyRepository();
  });

  describe('create', () => {
    it('creates an organization on the free plan, with no note', async () => {
      const created = await repository.create({
        name: 'Acme Corp',
        slug: 'acme',
      });

      expect(created).toMatchObject({
        name: 'Acme Corp',
        slug: 'acme',
        plan: 'free',
        operatorNote: null,
      });
      expect(created.id).toEqual(expect.any(String));
      expect(created.createdAt).toBeInstanceOf(Date);
    });

    it('throws ConflictError when the slug is taken', async () => {
      await repository.create({ name: 'Acme Corp', slug: 'acme' });

      await expect(
        repository.create({ name: 'Another Acme', slug: 'acme' }),
      ).rejects.toThrow(ConflictError);
    });
  });

  describe('findBySlug', () => {
    it('finds the organization with this slug', async () => {
      const created = await repository.create({
        name: 'Acme Corp',
        slug: 'acme',
      });

      await expect(repository.findBySlug('acme')).resolves.toEqual(created);
    });

    it('returns null when no organization has this slug', async () => {
      await expect(repository.findBySlug('acme')).resolves.toBeNull();
    });
  });

  describe('update', () => {
    it('changes the fields it is given and leaves the others', async () => {
      const created = await repository.create({
        name: 'Acme Corp',
        slug: 'acme',
      });

      const updated = await repository.update('acme', { plan: 'team' });

      expect(updated).toEqual({ ...created, plan: 'team' });
      await expect(repository.findBySlug('acme')).resolves.toEqual(updated);
    });

    it('leaves a field alone when its change is undefined', async () => {
      await repository.create({ name: 'Acme Corp', slug: 'acme' });

      const updated = await repository.update('acme', {
        name: undefined,
        plan: 'team',
      });

      expect(updated?.name).toBe('Acme Corp');
    });

    it('removes the note when the change is null', async () => {
      await repository.create({ name: 'Acme Corp', slug: 'acme' });
      await repository.update('acme', { operatorNote: 'Renewal on Friday.' });

      const updated = await repository.update('acme', { operatorNote: null });

      expect(updated?.operatorNote).toBeNull();
    });

    it('changes only the organization with this slug', async () => {
      await repository.create({ name: 'Acme Corp', slug: 'acme' });
      const initech = await repository.create({
        name: 'Initech',
        slug: 'initech',
      });

      await repository.update('acme', { name: 'Acme Inc' });

      await expect(repository.findBySlug('initech')).resolves.toEqual(initech);
    });

    it('returns null when no organization has this slug', async () => {
      await expect(
        repository.update('acme', { name: 'Acme Inc' }),
      ).resolves.toBeNull();
    });
  });
}
