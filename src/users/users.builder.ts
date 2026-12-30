import { randomUUID } from 'node:crypto';
import type { RegisterInput } from './users.service.js';

/**
 * What a person fills in to register, for a test: valid, with an email no
 * other test (and no earlier run) has used. Pass only the values your test is
 * about.
 */
export function aNewUser(values: Partial<RegisterInput> = {}): RegisterInput {
  return {
    email: values.email ?? `test-${randomUUID()}@example.com`,
    displayName: values.displayName ?? 'Dana',
    password: values.password ?? 'correct horse battery',
  };
}
