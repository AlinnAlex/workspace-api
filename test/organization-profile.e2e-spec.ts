import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { aNewOrganization } from '../src/organizations/organizations.builder.js';
import { createTestApp } from './app.js';

// An organization's description and time zone, as a client meets them: when it
// creates the organization, reads it and changes it.
describe('organization profile', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  function create(values: object = {}): request.Test {
    return request(app.getHttpServer())
      .post('/organizations')
      .send({ ...aNewOrganization(), ...values });
  }

  function update(slug: string, body: object): request.Test {
    return request(app.getHttpServer())
      .patch(`/organizations/${slug}`)
      .send(body);
  }

  async function read(slug: string): Promise<unknown> {
    const res = await request(app.getHttpServer())
      .get(`/organizations/${slug}`)
      .expect(200);
    return res.body;
  }

  // An organization that exists, with these values, for a test about what
  // happens to it next.
  async function givenOrganization(values: object = {}): Promise<string> {
    const res = await create(values).expect(201);
    return res.body.slug;
  }

  function fieldError(field: string, code: string): object {
    return { pointer: `#/${field}`, code, detail: expect.any(String) };
  }

  describe('creating', () => {
    it('has no description and is in UTC when neither is given', async () => {
      const res = await create().expect(201);

      expect(res.body).toMatchObject({ description: null, timezone: 'UTC' });
      expect(await read(res.body.slug)).toEqual(res.body);
    });

    it('keeps the description and the time zone it is given', async () => {
      const values = {
        description: 'We make everything.',
        timezone: 'Europe/Bucharest',
      };

      const res = await create(values).expect(201);

      expect(res.body).toMatchObject(values);
      expect(await read(res.body.slug)).toEqual(res.body);
    });
  });

  describe('changing', () => {
    it('changes the description and leaves the rest', async () => {
      const slug = await givenOrganization({ timezone: 'Europe/Bucharest' });
      const before = await read(slug);

      const res = await update(slug, {
        description: 'We make everything.',
      }).expect(200);

      expect(res.body).toEqual({
        ...(before as object),
        description: 'We make everything.',
      });
      expect(await read(slug)).toEqual(res.body);
    });

    it('changes the time zone and leaves the rest', async () => {
      const slug = await givenOrganization({
        description: 'We make everything.',
      });
      const before = await read(slug);

      const res = await update(slug, { timezone: 'Asia/Tokyo' }).expect(200);

      expect(res.body).toEqual({
        ...(before as object),
        timezone: 'Asia/Tokyo',
      });
      expect(await read(slug)).toEqual(res.body);
    });

    // What a client written before these fields existed sends.
    it('changes only the name when only the name is sent', async () => {
      const slug = await givenOrganization({
        description: 'We make everything.',
        timezone: 'Europe/Bucharest',
      });

      const res = await update(slug, { name: 'Acme Inc' }).expect(200);

      expect(res.body).toMatchObject({
        name: 'Acme Inc',
        description: 'We make everything.',
        timezone: 'Europe/Bucharest',
      });
    });

    it('changes all three at once', async () => {
      const slug = await givenOrganization();
      const values = {
        name: 'Acme Inc',
        description: 'We make everything.',
        timezone: 'Asia/Tokyo',
      };

      const res = await update(slug, values).expect(200);

      expect(res.body).toMatchObject(values);
    });

    it('changes nothing when one of the values is refused', async () => {
      const slug = await givenOrganization();
      const before = await read(slug);

      await update(slug, {
        name: 'Acme Inc',
        description: 'We make everything.',
        timezone: 'Mars/Phobos',
      }).expect(400);

      expect(await read(slug)).toEqual(before);
    });

    it('answers 404 for a slug nobody has', async () => {
      const { slug } = aNewOrganization();

      const res = await update(slug, { timezone: 'Asia/Tokyo' }).expect(404);

      expect(res.body).toMatchObject({
        detail: `organization "${slug}" not found`,
      });
    });
  });

  describe('the description', () => {
    it('is kept without spaces at either end', async () => {
      const res = await create({ description: '  We make everything.\n' });

      expect(res.body).toMatchObject({ description: 'We make everything.' });
    });

    it.each([null, '', '   '])('is removed by %j', async (nothing) => {
      const slug = await givenOrganization({
        description: 'We make everything.',
      });

      const res = await update(slug, { description: nothing }).expect(200);

      expect(res.body).toMatchObject({ description: null });
      expect(await read(slug)).toEqual(res.body);
    });

    it.each([null, '', '   '])(
      'is absent when the organization is created with %j',
      async (nothing) => {
        const res = await create({ description: nothing }).expect(201);

        expect(res.body).toMatchObject({ description: null });
      },
    );

    it('can be 500 characters, not counting spaces at either end', async () => {
      const description = 'x'.repeat(500);

      const res = await create({ description: ` ${description} ` }).expect(201);

      expect(res.body).toMatchObject({ description });
    });

    it('cannot be 501 characters', async () => {
      const slug = await givenOrganization();
      const description = 'x'.repeat(501);

      const created = await create({ description }).expect(400);
      const updated = await update(slug, { description }).expect(400);

      const errors = [fieldError('description', 'too_long')];
      expect(created.body.errors).toEqual(errors);
      expect(updated.body.errors).toEqual(errors);
    });

    it('must be text', async () => {
      const res = await create({ description: 42 }).expect(400);

      expect(res.body.errors).toEqual([
        fieldError('description', 'invalid_type'),
      ]);
    });
  });

  describe('the time zone', () => {
    it.each(['UTC', 'Europe/Kyiv', 'America/Argentina/Buenos_Aires'])(
      'can be %s, and is given back as it was sent',
      async (timezone) => {
        const res = await create({ timezone }).expect(201);

        expect(res.body).toMatchObject({ timezone });
      },
    );

    // An offset isn't a time zone: Bucharest is +02:00 in winter and +03:00 in
    // summer.
    it.each(['Mars/Phobos', '+02:00', '-0500', ''])(
      'cannot be %j',
      async (timezone) => {
        const slug = await givenOrganization();

        const created = await create({ timezone }).expect(400);
        const updated = await update(slug, { timezone }).expect(400);

        const errors = [fieldError('timezone', 'invalid_format')];
        expect(created.body.errors).toEqual(errors);
        expect(updated.body.errors).toEqual(errors);
      },
    );

    it('cannot be removed', async () => {
      const slug = await givenOrganization();

      const res = await update(slug, { timezone: null }).expect(400);

      expect(res.body.errors).toEqual([fieldError('timezone', 'invalid_type')]);
    });
  });
});
