import { randomUUID } from 'node:crypto';
import { ConflictError } from '../common/errors.js';
import type { User } from './user.js';
import type {
  Credentials,
  NewUser,
  UsersRepository,
} from './users.repository.js';

/** Everything the service can call on the repository. */
export type UsersRepositoryShape = Pick<UsersRepository, keyof UsersRepository>;

/**
 * The repository with a Map instead of a table, for tests of the service. It
 * keeps the promises in users.repository.contract.ts, as the real one does.
 */
export class InMemoryUsersRepository implements UsersRepositoryShape {
  private readonly rows = new Map<string, { user: User; passwordHash: string }>();

  create(data: NewUser): Promise<User> {
    if (this.rows.has(data.email)) {
      return Promise.reject(
        new ConflictError('this email already has an account'),
      );
    }
    const user: User = {
      id: randomUUID(),
      email: data.email,
      displayName: data.displayName,
      createdAt: new Date(),
    };
    this.rows.set(data.email, { user, passwordHash: data.passwordHash });
    return Promise.resolve(user);
  }

  findCredentials(email: string): Promise<Credentials | null> {
    const row = this.rows.get(email);
    return Promise.resolve(
      row === undefined
        ? null
        : { userId: row.user.id, passwordHash: row.passwordHash },
    );
  }

  findById(id: string): Promise<User | null> {
    for (const { user } of this.rows.values()) {
      if (user.id === id) {
        return Promise.resolve(user);
      }
    }
    return Promise.resolve(null);
  }
}
