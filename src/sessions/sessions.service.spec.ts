import { UnauthenticatedError } from '../common/errors.js';
import { aNewUser } from '../users/users.builder.js';
import {
  InMemoryUsersRepository,
  type UsersRepositoryShape,
} from '../users/users.repository.fake.js';
import type { UsersRepository } from '../users/users.repository.js';
import { UsersService } from '../users/users.service.js';
import { hashSessionToken } from './session-token.js';
import {
  InMemorySessionsRepository,
  type SessionsRepositoryShape,
} from './sessions.repository.fake.js';
import type { SessionsRepository } from './sessions.repository.js';
import { SessionsService } from './sessions.service.js';

const DAY_MS = 24 * 60 * 60 * 1000;

describe('SessionsService', () => {
  let users: UsersRepositoryShape;
  let sessions: SessionsRepositoryShape;
  let service: SessionsService;

  const dana = aNewUser({
    email: 'dana@example.com',
    password: 'three small cats',
  });

  beforeEach(async () => {
    users = new InMemoryUsersRepository();
    sessions = new InMemorySessionsRepository();
    // The casts only waive the private `prisma` field, which no fake has.
    const usersService = new UsersService(users as UsersRepository);
    service = new SessionsService(
      sessions as SessionsRepository,
      usersService,
    );
    await usersService.register(dana);
  });

  async function danasId(): Promise<string | undefined> {
    return (await users.findCredentials('dana@example.com'))?.userId;
  }

  describe('signIn', () => {
    it('gives a token that says who is calling', async () => {
      const { token } = await service.signIn(dana);

      const caller = await service.findCaller(token);
      expect(caller.userId).toBe(await danasId());
    });

    it('lasts 30 days', async () => {
      const before = Date.now();
      const { token, expiresAt } = await service.signIn(dana);
      const after = Date.now();

      expect(expiresAt.getTime()).toBeGreaterThanOrEqual(before + 30 * DAY_MS);
      expect(expiresAt.getTime()).toBeLessThanOrEqual(after + 30 * DAY_MS);
      const caller = await service.findCaller(token);
      expect(caller.sessionExpiresAt).toEqual(expiresAt);
    });

    it('keeps the other devices signed in', async () => {
      const laptop = await service.signIn(dana);
      const phone = await service.signIn(dana);

      expect(phone.token).not.toBe(laptop.token);
      await expect(service.findCaller(laptop.token)).resolves.toBeDefined();
      await expect(service.findCaller(phone.token)).resolves.toBeDefined();
    });

    // Whoever copies the table must not be able to sign in with what it holds.
    it("doesn't store the token itself", async () => {
      const { token } = await service.signIn(dana);

      await expect(sessions.findByTokenHash(token)).resolves.toBeNull();
      await expect(
        sessions.findByTokenHash(hashSessionToken(token)),
      ).resolves.not.toBeNull();
    });
  });

  describe('findCaller', () => {
    it('refuses a token nobody was given', async () => {
      await expect(service.findCaller('made up')).rejects.toThrow(
        UnauthenticatedError,
      );
    });

    it('refuses a session that has ended, and accepts one that is about to', async () => {
      const userId = (await danasId()) ?? '';
      const session = (token: string, expiresAt: number) =>
        sessions.create({
          tokenHash: hashSessionToken(token),
          userId,
          expiresAt: new Date(expiresAt),
        });
      await session('ended', Date.now() - 1);
      await session('ends soon', Date.now() + 60_000);

      await expect(service.findCaller('ended')).rejects.toThrow(
        UnauthenticatedError,
      );
      await expect(service.findCaller('ends soon')).resolves.toMatchObject({
        userId,
      });
    });
  });
});
