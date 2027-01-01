import { ConflictError } from '../common/errors.js';
import type { UsersRepositoryShape } from './users.repository.fake.js';

/**
 * What the service may rely on, checked against the fake
 * (users.repository.fake.spec.ts) and the real repository
 * (users.repository.int-spec.ts).
 */
export function usersRepositoryContract(
  emptyRepository: () => Promise<UsersRepositoryShape>,
): void {
  let repository: UsersRepositoryShape;

  beforeEach(async () => {
    repository = await emptyRepository();
  });

  const dana = {
    email: 'dana@example.com',
    displayName: 'Dana',
    passwordHash: 'the hash of a password',
  };

  describe('create', () => {
    // toEqual, not toMatchObject: a passwordHash that came along would fail it.
    it('returns the user, without the password hash', async () => {
      const created = await repository.create(dana);

      expect(created).toEqual({
        id: expect.any(String),
        email: 'dana@example.com',
        displayName: 'Dana',
        createdAt: expect.any(Date),
      });
    });

    it('throws ConflictError when the email has an account, and keeps that one', async () => {
      await repository.create(dana);

      await expect(
        repository.create({ ...dana, passwordHash: 'another hash' }),
      ).rejects.toThrow(ConflictError);
      await expect(
        repository.findCredentials('dana@example.com'),
      ).resolves.toMatchObject({ passwordHash: 'the hash of a password' });
    });
  });

  describe('findCredentials', () => {
    it("finds the user's id and password hash", async () => {
      const { id } = await repository.create(dana);

      await expect(
        repository.findCredentials('dana@example.com'),
      ).resolves.toEqual({
        userId: id,
        passwordHash: 'the hash of a password',
      });
    });

    it('returns null when the email has no account', async () => {
      await expect(
        repository.findCredentials('nobody@example.com'),
      ).resolves.toBeNull();
    });
  });

  describe('findById', () => {
    it('finds the user, without the password hash', async () => {
      const created = await repository.create(dana);

      await expect(repository.findById(created.id)).resolves.toEqual(created);
    });

    it('returns null when no user has this ID', async () => {
      await expect(
        repository.findById('00000000-0000-7000-8000-000000000000'),
      ).resolves.toBeNull();
    });
  });
}
