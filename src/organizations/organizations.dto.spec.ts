import type { Organization } from './organization.js';
import { toOrganizationResponse } from './organizations.dto.js';

describe('toOrganizationResponse', () => {
  const organization: Organization = {
    id: '01a22e4d-8481-7ba0-9de3-d8c09074bdef',
    name: 'Acme Corp',
    slug: 'acme',
    plan: 'team',
    createdAt: new Date('2026-11-30T09:15:00.000Z'),
    operatorNote: 'Churn risk: offered 40% off until March.',
    description: 'We make everything.',
    timezone: 'Europe/Bucharest',
  };

  it('keeps the fields a client may see, and only those', () => {
    expect(toOrganizationResponse(organization)).toEqual({
      slug: 'acme',
      name: 'Acme Corp',
      plan: 'team',
      createdAt: '2026-11-30T09:15:00.000Z',
      description: 'We make everything.',
      timezone: 'Europe/Bucharest',
    });
  });

  it('leaves out a field the object has but its type does not mention', () => {
    // What the repository really returns: a row with every column of the
    // table, which can be more than Organization declares. Going through a
    // variable keeps TypeScript from objecting to the extra field, as it
    // never does for an object that comes from somewhere else.
    const row = { ...organization, billingEmail: 'cfo@acme.example' };
    const fromDatabase: Organization = row;

    expect(toOrganizationResponse(fromDatabase)).not.toHaveProperty(
      'billingEmail',
    );
  });
});
