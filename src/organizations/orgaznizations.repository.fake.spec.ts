import { organizationsRepositoryContract } from './organizations.repository.contracts.js';
import { InMemoryOrganizationsRepository } from './organizations.repository.fake.js';

// The fake keeps the same promises as the real repository: the contract runs
// against both (the real one in organizations.repository.int-spec.ts).
describe('InMemoryOrganizationsRepository', () => {
  organizationsRepositoryContract(() =>
    Promise.resolve(new InMemoryOrganizationsRepository()),
  );
});
