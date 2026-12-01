import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { OrganizationsService } from '../src/organizations/organizations.service.js';

// What these tests check is what a client sees: status codes, headers and
// bodies. They say nothing about how the code is arranged (lesson 7), only
// about the contract: which URL, which method, which status (lesson 8).
//
// Needs the database from compose.yaml running, with the migrations applied
// (`npx prisma migrate deploy`). Every test uses its own slug, so the tests
// don't depend on each other or on rows left from earlier runs.
describe('organizations', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  // A slug no other test (or earlier run) has used: "test-" and 12 hex digits.
  function uniqueSlug(): string {
    return `test-${randomUUID().slice(-12)}`;
  }

  function create(body: object): request.Test {
    return request(app.getHttpServer()).post('/organizations').send(body);
  }

  function update(slug: string, body: object): request.Test {
    return request(app.getHttpServer())
      .patch(`/organizations/${slug}`)
      .send(body);
  }

  function get(path: string): request.Test {
    return request(app.getHttpServer()).get(path);
  }

  describe('POST /organizations', () => {
    it('creates an organization on the free plan', async () => {
      const slug = uniqueSlug();

      const res = await create({ name: 'Acme Corp', slug }).expect(201);

      expect(res.body).toMatchObject({ name: 'Acme Corp', slug, plan: 'free' });
    });

    it('says where the new organization lives', async () => {
      const slug = uniqueSlug();

      const res = await create({ name: 'Acme Corp', slug }).expect(201);

      expect(res.headers.location).toBe(`/organizations/${slug}`);
    });

    it('gives a Location that leads to the organization it created', async () => {
      const created = await create({
        name: 'Acme Corp',
        slug: uniqueSlug(),
      }).expect(201);

      const res = await get(created.headers.location ?? '').expect(200);

      expect(res.body).toEqual(created.body);
    });

    it('derives the slug from the name when none is given', async () => {
      // A unique name, so the derived slug is unique too.
      const suffix = randomUUID().slice(-12);

      const res = await create({ name: `Școala Mea ${suffix}` }).expect(201);

      expect(res.body).toMatchObject({ slug: `scoala-mea-${suffix}` });
    });

    it('answers 409 when the slug is taken', async () => {
      const slug = uniqueSlug();
      await create({ name: 'First', slug }).expect(201);

      await create({ name: 'Second', slug }).expect(409);
    });

    it('answers 400 for a reserved slug', async () => {
      await create({ name: 'Admin', slug: 'admin' }).expect(400);
    });

    it('answers 400 for a slug with characters a URL would mangle', async () => {
      await create({ name: 'Acme', slug: 'Acme Corp!' }).expect(400);
    });

    it('answers 400 for an empty name', async () => {
      await create({ name: '   ', slug: uniqueSlug() }).expect(400);
    });

    it('answers 400 when the name is not a string', async () => {
      await create({ name: 42, slug: uniqueSlug() }).expect(400);
    });

    // Lesson 9: a form shows every problem at once, so the answer names them
    // all. Lesson 10: each one says where it is (test/problem-details...).
    it('names every field that has the wrong type, not only the first', async () => {
      const res = await create({ name: 42, slug: 7 }).expect(400);

      expect(res.body).toMatchObject({
        errors: [{ pointer: '#/name' }, { pointer: '#/slug' }],
      });
    });

    it('answers 400 when the body is not a JSON object', async () => {
      await create(['Acme Corp']).expect(400);
    });

    it('answers 400 when there is no body', async () => {
      await request(app.getHttpServer()).post('/organizations').expect(400);
    });

    it('never takes the plan from the client (SPEC section 5)', async () => {
      const slug = uniqueSlug();

      const res = await create({
        name: 'Acme Corp',
        slug,
        plan: 'enterprise',
      }).expect(201);

      expect(res.body).toMatchObject({ plan: 'free' });
    });
  });

  describe('GET /organizations/:slug', () => {
    it('returns the organization', async () => {
      const slug = uniqueSlug();
      await create({ name: 'Acme Corp', slug }).expect(201);

      const res = await get(`/organizations/${slug}`).expect(200);

      expect(res.body).toMatchObject({ name: 'Acme Corp', slug });
    });

    it('answers 404 for a slug nobody has', async () => {
      await get(`/organizations/${uniqueSlug()}`).expect(404);
    });
  });

  describe('PATCH /organizations/:slug', () => {
    it('renames the organization and keeps its slug', async () => {
      const slug = uniqueSlug();
      await create({ name: 'Acme Corp', slug }).expect(201);

      const res = await update(slug, { name: '  Acme Inc  ' }).expect(200);

      expect(res.body).toMatchObject({ name: 'Acme Inc', slug });
      const after = await get(`/organizations/${slug}`).expect(200);
      expect(after.body).toMatchObject({ name: 'Acme Inc' });
    });

    it('gives the same answer when the same change is sent twice', async () => {
      const slug = uniqueSlug();
      await create({ name: 'Acme Corp', slug }).expect(201);

      const first = await update(slug, { name: 'Acme Inc' }).expect(200);
      const second = await update(slug, { name: 'Acme Inc' }).expect(200);

      expect(second.body).toEqual(first.body);
    });

    it('answers 404 for a slug nobody has', async () => {
      const slug = uniqueSlug();

      const res = await update(slug, { name: 'Acme Inc' }).expect(404);

      // The service's answer, not "Cannot PATCH ...": the route must exist.
      expect(res.body).toMatchObject({
        detail: `organization "${slug}" not found`,
      });
    });

    it('answers 400 for an empty name', async () => {
      const slug = uniqueSlug();
      await create({ name: 'Acme Corp', slug }).expect(201);

      await update(slug, { name: '   ' }).expect(400);
    });

    it('answers 400 when the body has no name', async () => {
      const slug = uniqueSlug();
      await create({ name: 'Acme Corp', slug }).expect(201);

      await update(slug, {}).expect(400);
    });

    it('answers 400 when the name is not a string', async () => {
      const slug = uniqueSlug();
      await create({ name: 'Acme Corp', slug }).expect(201);

      const res = await update(slug, { name: 42 }).expect(400);

      expect(res.body).toMatchObject({ errors: [{ pointer: '#/name' }] });
    });

    it('never changes the slug (SPEC section 5)', async () => {
      const slug = uniqueSlug();
      await create({ name: 'Acme Corp', slug }).expect(201);

      await update(slug, { name: 'Acme Inc', slug: uniqueSlug() }).expect(200);

      await get(`/organizations/${slug}`).expect(200);
    });

    it('never changes the plan (SPEC section 5)', async () => {
      const slug = uniqueSlug();
      await create({ name: 'Acme Corp', slug }).expect(201);

      await update(slug, { name: 'Acme Inc', plan: 'enterprise' }).expect(200);

      const after = await get(`/organizations/${slug}`).expect(200);
      expect(after.body).toMatchObject({ plan: 'free' });
    });
  });

  // Lesson 12: a response shows the fields the API chose to publish, and no
  // other. These look at the whole body, not at a few fields of it, because
  // the bug they guard against is a field nobody asked for.
  describe('what a client sees (SPEC section 5)', () => {
    const PUBLIC_FIELDS = ['createdAt', 'name', 'plan', 'slug'];

    function fieldsOf(body: object): string[] {
      return Object.keys(body).sort();
    }

    it('POST answers with the public fields and nothing else', async () => {
      const res = await create({ name: 'Acme Corp', slug: uniqueSlug() });

      expect(fieldsOf(res.body)).toEqual(PUBLIC_FIELDS);
    });

    it('GET answers with the public fields and nothing else', async () => {
      const slug = uniqueSlug();
      await create({ name: 'Acme Corp', slug }).expect(201);

      const res = await get(`/organizations/${slug}`).expect(200);

      expect(fieldsOf(res.body)).toEqual(PUBLIC_FIELDS);
    });

    it('PATCH answers with the public fields and nothing else', async () => {
      const slug = uniqueSlug();
      await create({ name: 'Acme Corp', slug }).expect(201);

      const res = await update(slug, { name: 'Acme Inc' }).expect(200);

      expect(fieldsOf(res.body)).toEqual(PUBLIC_FIELDS);
    });

    it("never shows the operator's note", async () => {
      const slug = uniqueSlug();
      await create({ name: 'Acme Corp', slug }).expect(201);
      const note = `churn risk ${randomUUID()}`;
      await app.get(OrganizationsService).setOperatorNote(slug, note);

      const read = await get(`/organizations/${slug}`).expect(200);
      const renamed = await update(slug, { name: 'Acme Inc' }).expect(200);

      expect(JSON.stringify(read.body)).not.toContain(note);
      expect(JSON.stringify(renamed.body)).not.toContain(note);
    });

    it('sends the creation time as an ISO 8601 timestamp in UTC', async () => {
      const res = await create({ name: 'Acme Corp', slug: uniqueSlug() });

      expect(res.body).toMatchObject({
        createdAt: expect.stringMatching(
          /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/,
        ),
      });
    });
  });
});
