import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { AppLogger } from '../src/logging/app-logger.js';
import { DATABASE_URL } from '../src/prisma/prisma.constants.js';

type LogRecord = Record<string, unknown>;

// The error contract (lesson 10, SPEC section 13): every error response is
// Problem Details (RFC 9457), whoever refused the request. These tests check
// what a client sees, the way a client's code would read it.
//
// Needs the database from compose.yaml running, like the other e2e tests.
describe('error responses', () => {
  let app: INestApplication<App> | undefined;
  let lines: string[];

  beforeEach(() => {
    // Collect what the app writes, to check what it logged.
    lines = [];
    const collect = (chunk: unknown): boolean => {
      lines.push(...String(chunk).split('\n').filter(Boolean));
      return true;
    };
    vi.spyOn(process.stdout, 'write').mockImplementation(collect);
    vi.spyOn(process.stderr, 'write').mockImplementation(collect);
  });

  afterEach(async () => {
    await app?.close();
    app = undefined;
    vi.restoreAllMocks();
  });

  // Boots the app the way main.ts does. With `databaseUrl`, the real
  // PrismaService gets that URL instead of the one from .env.
  async function boot(databaseUrl?: string): Promise<INestApplication<App>> {
    let builder = Test.createTestingModule({ imports: [AppModule] });
    if (databaseUrl) {
      builder = builder.overrideProvider(DATABASE_URL).useValue(databaseUrl);
    }
    const moduleRef = await builder.compile();
    const nestApp = moduleRef.createNestApplication<INestApplication<App>>({
      bufferLogs: true,
    });
    nestApp.useLogger(nestApp.get(AppLogger));
    await nestApp.init();
    return nestApp;
  }

  function server(): App {
    if (!app) throw new Error('boot() first');
    return app.getHttpServer();
  }

  function uniqueSlug(): string {
    return `test-${randomUUID().slice(-12)}`;
  }

  describe('one shape for every refusal', () => {
    // Each of these is refused by a different part of the app.
    const refusals: [string, () => request.Test, number, string][] = [
      [
        'a body that breaks its schema (the validation pipe)',
        () => request(server()).post('/organizations').send({ name: 42 }),
        400,
        'Bad Request',
      ],
      [
        'a broken rule (the service)',
        () => request(server()).post('/organizations').send({ name: '   ' }),
        400,
        'Bad Request',
      ],
      [
        'a body that is not JSON (the body parser)',
        () =>
          request(server())
            .post('/organizations')
            .set('Content-Type', 'application/json')
            .send('{"name": "Acme",'),
        400,
        'Bad Request',
      ],
      [
        'an organization nobody has (the service)',
        () => request(server()).get(`/organizations/${uniqueSlug()}`),
        404,
        'Not Found',
      ],
      [
        'a route that does not exist (Nest)',
        () => request(server()).get('/nope'),
        404,
        'Not Found',
      ],
    ];

    it.each(refusals)(
      'answers %s as application/problem+json',
      async (_what, send, status, title) => {
        app = await boot();

        const res = await send().expect(status);

        expect(res.headers['content-type']).toMatch(
          /^application\/problem\+json/,
        );
        expect(res.body).toMatchObject({ type: 'about:blank', title, status });
        expect(typeof res.body.detail).toBe('string');
      },
    );

    it('answers a taken slug as a 409 problem', async () => {
      app = await boot();
      const slug = uniqueSlug();
      await request(server())
        .post('/organizations')
        .send({ name: 'First', slug })
        .expect(201);

      const res = await request(server())
        .post('/organizations')
        .send({ name: 'Second', slug })
        .expect(409);

      expect(res.body).toMatchObject({
        type: 'about:blank',
        title: 'Conflict',
        status: 409,
        detail: `slug "${slug}" is already taken`,
      });
    });

    it('carries the request ID the response header and the logs carry', async () => {
      app = await boot();

      const res = await request(server()).get('/nope').expect(404);

      expect(res.body.requestId).toBe(res.headers['x-request-id']);
    });
  });

  // Each field error says where the value is (`pointer`), why it's wrong in a
  // word a program can compare (`code`, lesson 14), and the same in a
  // sentence for the client's developer (`detail`). SPEC section 13.
  describe('field errors a form can show next to its inputs', () => {
    it('points at every field of the body that has the wrong type', async () => {
      app = await boot();

      const res = await request(server())
        .post('/organizations')
        .send({ name: 42, slug: 7 })
        .expect(400);

      expect(res.body.errors).toEqual([
        { pointer: '#/name', code: 'invalid_type', detail: expect.any(String) },
        { pointer: '#/slug', code: 'invalid_type', detail: expect.any(String) },
      ]);
    });

    it('says a missing field has the wrong type', async () => {
      app = await boot();

      const res = await request(server())
        .post('/organizations')
        .send({})
        .expect(400);

      expect(res.body.errors).toEqual([
        { pointer: '#/name', code: 'invalid_type', detail: expect.any(String) },
      ]);
    });

    it('points at the whole body when it is not an object', async () => {
      app = await boot();

      const res = await request(server())
        .post('/organizations')
        .send(['Acme Corp'])
        .expect(400);

      expect(res.body.errors).toEqual([
        { pointer: '#', code: 'invalid_type', detail: expect.any(String) },
      ]);
    });

    it('reports a broken rule the same way as a wrong type', async () => {
      app = await boot();

      const res = await request(server())
        .post('/organizations')
        .send({ name: '   ' })
        .expect(400);

      expect(res.body.errors).toEqual([
        {
          pointer: '#/name',
          code: 'blank',
          detail: 'name must be 1 to 100 characters',
        },
      ]);
    });

    it('says when the name is too long', async () => {
      app = await boot();

      const res = await request(server())
        .post('/organizations')
        .send({ name: 'x'.repeat(101), slug: uniqueSlug() })
        .expect(400);

      expect(res.body.errors).toEqual([
        {
          pointer: '#/name',
          code: 'too_long',
          detail: 'name must be 1 to 100 characters',
        },
      ]);
    });

    it('says when the slug has the wrong format', async () => {
      app = await boot();

      const res = await request(server())
        .post('/organizations')
        .send({ name: 'Acme', slug: 'Acme Corp' })
        .expect(400);

      expect(res.body.errors).toEqual([
        {
          pointer: '#/slug',
          code: 'invalid_format',
          detail: expect.any(String),
        },
      ]);
    });

    it('points at the slug when the slug is reserved', async () => {
      app = await boot();

      const res = await request(server())
        .post('/organizations')
        .send({ name: 'Admin', slug: 'admin' })
        .expect(400);

      expect(res.body.errors).toEqual([
        {
          pointer: '#/slug',
          code: 'reserved',
          detail: 'slug "admin" is reserved',
        },
      ]);
    });

    it('answers a rename the same way', async () => {
      app = await boot();
      const slug = uniqueSlug();
      await request(server())
        .post('/organizations')
        .send({ name: 'Acme', slug })
        .expect(201);

      const res = await request(server())
        .patch(`/organizations/${slug}`)
        .send({ name: '' })
        .expect(400);

      expect(res.body.errors).toEqual([
        {
          pointer: '#/name',
          code: 'blank',
          detail: 'name must be 1 to 100 characters',
        },
      ]);
    });
  });

  describe('an unexpected error', () => {
    // A port where nothing listens: a real connection failure from the real
    // driver, so the error is the one an outage produces.
    const unreachable =
      'postgresql://workspace:workspace@127.0.0.1:1/workspace';

    it('answers 500 and says nothing about what failed', async () => {
      app = await boot(unreachable);

      const res = await request(server())
        .get('/organizations/acme')
        .expect(500);

      expect(res.headers['content-type']).toMatch(
        /^application\/problem\+json/,
      );
      expect(res.body).toMatchObject({
        type: 'about:blank',
        title: 'Internal Server Error',
        status: 500,
      });
      // Nothing from the error itself: not the ORM, the query, the host or
      // the port, and no stack trace.
      const text = JSON.stringify(res.body);
      for (const leak of ['prisma', 'invocation', '127.0.0.1', 'stack']) {
        expect(text.toLowerCase()).not.toContain(leak);
      }
    });

    it('logs the error with the request ID the client was given', async () => {
      app = await boot(unreachable);

      const res = await request(server())
        .get('/organizations/acme')
        .expect(500);

      const records = lines
        .filter((line) => line.startsWith('{'))
        .map((line) => JSON.parse(line) as LogRecord);
      const logged = records.find((r) => r.message === 'unexpected error');
      expect(logged).toMatchObject({
        level: 'error',
        requestId: res.body.requestId,
        error: { name: 'PrismaClientKnownRequestError' },
      });
    });
  });
});
