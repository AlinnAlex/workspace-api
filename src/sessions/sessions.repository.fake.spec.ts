import { randomUUID } from 'node:crypto';
import { sessionsRepositoryContract } from './sessions.repository.contract.js';
import { InMemorySessionsRepository } from './sessions.repository.fake.js';

describe('InMemorySessionsRepository', () => {
  sessionsRepositoryContract(() =>
    Promise.resolve({
      repository: new InMemorySessionsRepository(),
      userId: randomUUID(),
    }),
  );
});
