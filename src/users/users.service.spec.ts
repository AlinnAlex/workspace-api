import { InvalidInputError, UnauthenticatedError } from '../common/errors.js';
import { passwordMatches } from './password.js';
import { aNewUser } from './users.builder.js';
import {
  InMemoryUsersRepository,
  type UsersRepositoryShape,
} from './users.repository.fake.js';
import type { UsersRepository } from './users.repository.js';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
  let repository: UsersRepositoryShape;
  let service: UsersService;

  beforeEach(() => {
    repository = new InMemoryUsersRepository();
    // The cast only waives the private `prisma` field, which no fake has.
    service = new UsersService(repository as UsersRepository);
  });

  async function storedHash(email: string): Promise<string> {
    const credentials = await repository.findCredentials(email);
    if (credentials === null) {
      throw new Error(`no account for ${email}`);
    }
    return credentials.passwordHash;
  }

  describe('register', () => {
    it('stores a hash that matches the password, and not the password', async () => {
      await service.register(
        aNewUser({ email: 'dana@example.com', password: 'three small cats' }),
      );

      const hash = await storedHash('dana@example.com');
      expect(hash).not.toContain('three small cats');
      await expect(passwordMatches(hash, 'three small cats')).resolves.toBe(true);
    });

    it('keeps the password exactly as typed, spaces included', async () => {
      await service.register(
        aNewUser({ email: 'dana@example.com', password: '  three small cats ' }),
      );

      const hash = await storedHash('dana@example.com');
      await expect(passwordMatches(hash, 'three small cats')).resolves.toBe(false);
    });

    it.each(['dana@example.com', ' Dana@Example.COM '])(
      'says nothing when %j has an account, and leaves that account alone',
      async (email) => {
        await service.register(
          aNewUser({ email: 'dana@example.com', password: 'three small cats' }),
        );

        await expect(
          service.register(aNewUser({ email, password: 'four large dogs!' })),
        ).resolves.toBeUndefined();

        const hash = await storedHash('dana@example.com');
        await expect(passwordMatches(hash, 'three small cats')).resolves.toBe(true);
      },
    );

    it.each([
      ['email', 'invalid_format', { email: 'dana' }],
      ['displayName', 'blank', { displayName: '   ' }],
      ['displayName', 'too_long', { displayName: 'x'.repeat(101) }],
      ['password', 'too_short', { password: 'x'.repeat(11) }],
      ['password', 'too_long', { password: 'x'.repeat(129) }],
    ])('refuses a wrong %s: %s', async (field, code, values) => {
      const refusal = await service
        .register(aNewUser(values))
        .catch((error: unknown) => error);

      expect(refusal).toBeInstanceOf(InvalidInputError);
      expect(refusal).toMatchObject({ field, code });
    });
  });

  describe('checkCredentials', () => {
    beforeEach(async () => {
      await service.register(
        aNewUser({ email: 'dana@example.com', password: 'three small cats' }),
      );
    });

    it.each(['dana@example.com', ' Dana@Example.COM '])(
      'says whose account it is, for %j and the right password',
      async (email) => {
        const userId = await service.checkCredentials(email, 'three small cats');

        const credentials = await repository.findCredentials('dana@example.com');
        expect(userId).toBe(credentials?.userId);
      },
    );

    it.each([
      ['a wrong password', 'dana@example.com', 'four large dogs!'],
      ['an unknown email', 'erin@example.com', 'three small cats'],
      ['a password too short to be one', 'dana@example.com', 'short'],
    ])('refuses %s, in the same words', async (_case, email, password) => {
      const refusal = await service
        .checkCredentials(email, password)
        .catch((error: unknown) => error);

      expect(refusal).toBeInstanceOf(UnauthenticatedError);
      expect(refusal).toMatchObject({
        message: 'the email or password is wrong',
      });
    });
  });
});
