import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { aNewOrganization } from '../src/organizations/organizations.builder.js';
import { createTestApp } from './app.js';

// The API runs as several copies at once, and a client's next request can
// reach any of them. Two apps on one database are two copies: each has its own
// providers, so its own memory.
describe('two copies of the API', () => {
  let first: INestApplication<App>;
  let second: INestApplication<App>;

  beforeAll(async () => {
    first = await createTestApp();
    second = await createTestApp();
  });

  afterAll(async () => {
    await first.close();
    await second.close();
  });

  it('shows a rename made through one copy when the other is asked', async () => {
    const { slug, name } = aNewOrganization({ name: 'Acme Corp' });
    await request(first.getHttpServer())
      .post('/organizations')
      .send({ slug, name })
      .expect(201);
    // The second copy has seen the organization before the rename.
    await request(second.getHttpServer())
      .get(`/organizations/${slug}`)
      .expect(200);

    await request(first.getHttpServer())
      .patch(`/organizations/${slug}`)
      .send({ name: 'Acme Inc' })
      .expect(200);

    const res = await request(second.getHttpServer())
      .get(`/organizations/${slug}`)
      .expect(200);
    expect(res.body).toMatchObject({ name: 'Acme Inc' });
  });
});
