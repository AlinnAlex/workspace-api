import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { setTimeout } from 'node:timers/promises';
import { AppConfig } from '../config/config.js';
import { runWithRequestContext } from './request-context.js';
import { LoggingModule } from './logging-module.js';
import { AppLogger } from './app-logger.js';

// Builds the AppLogger exactly as the app does, from LoggingModule, with a
// configuration given here instead of read from the environment.
async function buildLogger(
  logLevel: AppConfig['logLevel'],
): Promise<AppLogger> {
  const moduleRef = await Test.createTestingModule({ imports: [LoggingModule] })
    .overrideProvider(AppConfig)
    .useValue({ port: 3000, databaseUrl: 'postgresql://x', logLevel })
    .compile();
  return moduleRef.get(AppLogger);
}

describe('AppLogger', () => {
  // What the logger writes, one entry per line, from stdout and stderr.
  let lines: string[];

  beforeEach(() => {
    lines = [];
    const collect = (chunk: unknown): boolean => {
      lines.push(...String(chunk).split('\n').filter(Boolean));
      return true;
    };
    vi.spyOn(process.stdout, 'write').mockImplementation(collect);
    vi.spyOn(process.stderr, 'write').mockImplementation(collect);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function records(): Record<string, unknown>[] {
    return lines.map((line) => JSON.parse(line) as Record<string, unknown>);
  }

  it('writes one JSON object per line', async () => {
    const logger = await buildLogger('log');

    logger.log('digest sent', 'DigestService');

    expect(records()).toEqual([
      expect.objectContaining({
        level: 'log',
        message: 'digest sent',
        context: 'DigestService',
      }),
    ]);
  });

  it('puts fields passed as an object next to the message', async () => {
    const logger = await buildLogger('log');

    logger.log('request finished', { status: 201, durationMs: 12 }, 'HTTP');

    expect(records()[0]).toMatchObject({
      message: 'request finished',
      status: 201,
      durationMs: 12,
    });
  });

  it('adds the request ID inside a request, and none outside', async () => {
    const logger = await buildLogger('log');

    logger.log('at startup');
    runWithRequestContext({ requestId: 'req-1' }, () => {
      logger.log('inside a request');
    });

    const [outside, inside] = records();
    expect(outside).not.toHaveProperty('requestId');
    expect(inside).toMatchObject({ requestId: 'req-1' });
  });

  it('keeps each request its own ID across awaits', async () => {
    const logger = await buildLogger('log');
    // Two requests whose steps interleave, like the lesson's digest demo.
    const request = (requestId: string, waitMs: number) =>
      runWithRequestContext({ requestId }, async () => {
        logger.log('step 1');
        await setTimeout(waitMs);
        logger.log('step 2');
      });

    await Promise.all([request('slow', 30), request('fast', 5)]);

    expect(
      records().map((r) => `${String(r.requestId)} ${String(r.message)}`),
    ).toEqual(['slow step 1', 'fast step 1', 'fast step 2', 'slow step 2']);
  });

  it('reaches Logger instances, as main.ts sets it up', async () => {
    const logger = await buildLogger('log');
    Logger.overrideLogger(logger);

    new Logger('HealthService').warn('database check failed');

    expect(records()[0]).toMatchObject({
      level: 'warn',
      context: 'HealthService',
      message: 'database check failed',
    });
    Logger.overrideLogger(false);
  });

  it('skips levels below the configured one', async () => {
    const logger = await buildLogger('warn');

    logger.debug('SELECT 1');
    logger.log('request finished');
    logger.warn('database check failed');

    expect(records().map((r) => r.level)).toEqual(['warn']);
  });

  it('writes an error with its stack as fields', async () => {
    const logger = await buildLogger('log');

    logger.error(new Error('mail provider unavailable'));

    expect(records()[0]).toMatchObject({
      level: 'error',
      message: 'mail provider unavailable',
      error: {
        name: 'Error',
        stack: expect.stringContaining('app-logger.spec.ts'),
      },
    });
  });

  it('masks secret-looking keys in logged objects, at any depth', async () => {
    const logger = await buildLogger('log');

    logger.log('login attempt', {
      email: 'alice@example.com',
      password: 'hunter2',
      headers: { authorization: 'Bearer abc', cookie: 'sid=1' },
    });

    const line = lines.join('\n');
    expect(line).not.toContain('hunter2');
    expect(line).not.toContain('Bearer abc');
    expect(line).not.toContain('sid=1');
    expect(records()[0]).toMatchObject({ password: '[REDACTED]' });
  });

  // Not a feature: the limit of the safety net, written down so nobody relies
  // on it. Redaction looks at keys; text in the message is printed as is.
  it('cannot mask a secret written into the message text', async () => {
    const logger = await buildLogger('log');

    logger.log(`login attempt ${JSON.stringify({ password: 'hunter2' })}`);

    expect(lines.join('\n')).toContain('hunter2');
  });
});
