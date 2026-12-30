import { randomUUID } from 'node:crypto';
import type { NewOrganization } from './organizations.repository.js';

/**
 * A new organization for a test: valid, with a slug no other test (and no
 * earlier run) has used. Pass only the values your test is about:
 *
 *   service.create(aNewOrganization({ name: 'x'.repeat(100) }))
 *
 * The other values are there because the code needs them, and no test may
 * rely on what they are: a value a test checks, it states, or it compares
 * with what it created.
 */
export function aNewOrganization(
  values: Partial<NewOrganization> = {},
): NewOrganization {
  return {
    // `??` and not a spread: `{ ...defaults, ...values }` would copy an
    // explicit `slug: undefined` over the default.
    name: values.name ?? 'Acme Corp',
    slug: values.slug ?? `test-${randomUUID().slice(-12)}`,
    description: values.description ?? null,
    timezone: values.timezone ?? 'UTC'
  };
}
