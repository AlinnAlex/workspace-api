import type {
  NewSession,
  Session,
  SessionsRepository,
} from './sessions.repository.js';

/** Everything the service can call on the repository. */
export type SessionsRepositoryShape = Pick<
  SessionsRepository,
  keyof SessionsRepository
>;

/**
 * The repository with a Map instead of a table, for tests of the service. It
 * keeps the promises in sessions.repository.contract.ts, as the real one does.
 */
export class InMemorySessionsRepository implements SessionsRepositoryShape {
  private readonly rows = new Map<string, Session>();

  create({ tokenHash, userId, expiresAt }: NewSession): Promise<void> {
    this.rows.set(tokenHash, { userId, expiresAt });
    return Promise.resolve();
  }

  findByTokenHash(tokenHash: string): Promise<Session | null> {
    return Promise.resolve(this.rows.get(tokenHash) ?? null);
  }
}
