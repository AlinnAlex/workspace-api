import type { SessionsRepositoryShape } from './sessions.repository.fake.js';

/**
 * What the service may rely on, checked against the fake
 * (sessions.repository.fake.spec.ts) and the real repository
 * (sessions.repository.int-spec.ts).
 */
export function sessionsRepositoryContract(
  // A session belongs to a user, and the real table insists that they exist.
  setUp: () => Promise<{ repository: SessionsRepositoryShape; userId: string }>,
): void {
  let repository: SessionsRepositoryShape;
  let userId: string;

  beforeEach(async () => {
    ({ repository, userId } = await setUp());
  });

  const expiresAt = new Date('2030-01-31T12:00:00.000Z');

  describe('findByTokenHash', () => {
    it('finds whose session it is, and when it ends', async () => {
      await repository.create({ tokenHash: 'hash one', userId, expiresAt });

      await expect(repository.findByTokenHash('hash one')).resolves.toEqual({
        userId,
        expiresAt,
      });
    });

    it('returns null when no session has this hash', async () => {
      await repository.create({ tokenHash: 'hash one', userId, expiresAt });

      await expect(repository.findByTokenHash('hash two')).resolves.toBeNull();
    });

    it('finds each of the sessions one person has', async () => {
      const later = new Date('2030-02-01T12:00:00.000Z');
      await repository.create({ tokenHash: 'laptop', userId, expiresAt });
      await repository.create({ tokenHash: 'phone', userId, expiresAt: later });

      await expect(repository.findByTokenHash('laptop')).resolves.toEqual({
        userId,
        expiresAt,
      });
      await expect(repository.findByTokenHash('phone')).resolves.toEqual({
        userId,
        expiresAt: later,
      });
    });
  });
}
