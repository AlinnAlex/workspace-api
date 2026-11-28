import { Logger, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';

// Needs the database from compose.yaml running and a .env file, like the
// health tests: it boots the whole app.
describe('access log', () => {
  let app: INestApplication<App>;
  let lines: string[];

  beforeEach(async () => {
    // Collect what the app logs instead of printing it.
    lines = [];
    vi.spyOn(Logger.prototype, 'log').mockImplementation((message) => {
      lines.push(String(message));
    });

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
    vi.restoreAllMocks();
  });

  // The access line is written when the response closes, which can be a
  // moment after supertest has the response in hand.
  async function accessLine(prefix: string): Promise<string | undefined> {
    await vi.waitFor(() => {
      if (!lines.some((l) => l.startsWith(prefix))) throw new Error('no line');
    });
    return lines.find((l) => l.startsWith(prefix));
  }

  it('logs a successful request with its status and duration', async () => {
    await request(app.getHttpServer()).get('/health').expect(200);

    expect(await accessLine('GET /health')).toMatch(/^GET \/health 200 \d+ms$/);
  });

  it('logs a request that matches no route', async () => {
    await request(app.getHttpServer()).get('/no-such-route').expect(404);

    expect(await accessLine('GET /no-such-route')).toMatch(
      /^GET \/no-such-route 404 \d+ms$/,
    );
  });

  it('leaves the query string out of the log', async () => {
    await request(app.getHttpServer())
      .get('/no-such-route?token=secret')
      .expect(404);

    const line = await accessLine('GET /no-such-route');
    expect(line).not.toContain('secret');
  });
});
