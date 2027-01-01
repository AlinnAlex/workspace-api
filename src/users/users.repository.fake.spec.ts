import { usersRepositoryContract } from './users.repository.contract.js';
import { InMemoryUsersRepository } from './users.repository.fake.js';

describe('InMemoryUsersRepository', () => {
  usersRepositoryContract(() => Promise.resolve(new InMemoryUsersRepository()));
});
