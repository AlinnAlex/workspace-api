import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { AppLogger } from '../src/logging/app-logger.js';
import { DATABASE_URL } from '../src/prisma/prisma.constants.js';

type LogRecord = Record<string, unknown>;

// Needs the database from compose.yaml running and a .env file, like the
// health tests: it boots the whole app.
describe('logging', () => {
  let app: INestApplication<App> | undefined;
  let lines: string[];

  beforeEach(() => {
    // Collect what the app writes instead of printing it.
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

  // Boots the app the way main.ts does: buffered startup logs, then AppLogger.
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

  // Every line the app wrote that is a JSON object.
  function records(): LogRecord[] {
    return lines
      .filter((line) => line.startsWith('{'))
      .map((line) => JSON.parse(line) as LogRecord);
  }

  // The access line is written when the response closes, which can be a
  // moment after supertest has the response in hand.
  async function accessLine(path: string): Promise<LogRecord> {
    let found: LogRecord | undefined;
    await vi.waitFor(() => {
      found = records().find(
        (r) => r.message === 'request finished' && r.path === path,
      );
      if (!found) throw new Error(`no access line for ${path}`);
    });
    return found as LogRecord;
  }

  it('sends every response with a request ID', async () => {
    app = await boot();

    const res = await request(app.getHttpServer()).get('/health').expect(200);

    expect(res.headers['x-request-id']).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
  });

  it('logs each request as fields, with its request ID', async () => {
    app = await boot();

    const res = await request(app.getHttpServer()).get('/health').expect(200);

    expect(await accessLine('/health')).toMatchObject({
      level: 'log',
      context: 'HTTP',
      method: 'GET',
      status: 200,
      durationMs: expect.any(Number),
      requestId: res.headers['x-request-id'],
    });
  });

  it('logs a request that matches no route', async () => {
    app = await boot();

    await request(app.getHttpServer()).get('/no-such-route').expect(404);

    expect(await accessLine('/no-such-route')).toMatchObject({ status: 404 });
  });

  it('leaves the query string out of the log', async () => {
    app = await boot();

    await request(app.getHttpServer())
      .get('/no-such-route?token=secret')
      .expect(404);

    await accessLine('/no-such-route');
    expect(lines.join('\n')).not.toContain('secret');
  });

  it('gives a line logged deep inside the request the same ID', async () => {
    // An unreachable database makes HealthService log a warning.
    app = await boot('postgresql://workspace:workspace@127.0.0.1:1/workspace');

    const res = await request(app.getHttpServer()).get('/health').expect(503);
    const requestId = res.headers['x-request-id'];

    await accessLine('/health');
    expect(
      records().find(
        (r) => r.context === 'HealthService' && r.level === 'warn',
      ),
    ).toMatchObject({ requestId });
  });

  it('keeps the IDs of concurrent requests apart', async () => {
    app = await boot();
    const server = app.getHttpServer();

    const responses = await Promise.all(
      Array.from({ length: 5 }, () => request(server).get('/health')),
    );
    const ids = responses.map((res) => res.headers['x-request-id']);

    expect(new Set(ids).size).toBe(5);
    await vi.waitFor(() => {
      const logged = records()
        .filter((r) => r.message === 'request finished')
        .map((r) => r.requestId);
      expect(logged).toHaveLength(5);
      expect(new Set(logged)).toEqual(new Set(ids));
    });
  });

  it('writes startup lines as JSON too, without a request ID', async () => {
    app = await boot();

    // Nest maps the routes while the app starts, before any request.
    const started = records().find((r) => r.context === 'RoutesResolver');
    expect(started).toBeDefined();
    expect(started).not.toHaveProperty('requestId');
  });
});
