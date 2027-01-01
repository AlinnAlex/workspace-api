import type { INestApplication } from '@nestjs/common';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import type { App } from 'supertest/types.js';
import { inject } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { setUpApp } from '../src/app.setup.js';
import { AppConfig, loadConfig } from '../src/config/config.js';

type Env = Record<string, string | undefined>;

/**
 * The configuration the tests run with, checked by the same loadConfig() as
 * the app's. It differs from your .env on purpose, and only here:
 *
 * - DATABASE_URL: the Postgres that test/global-setup.ts started for this run,
 *   never the one you develop against.
 * - LOG_LEVEL: error. A passing run prints nothing; an unexpected error, the
 *   thing you'd want to see, still prints.
 * - ACCESS_TOKEN_SECRET: one that is only for tests, and signs nothing else.
 *
 * A test that needs something else says so: `testConfig({ LOG_LEVEL: 'log' })`.
 */
export function testConfig(env: Env = {}): AppConfig {
  return loadConfig({
    DATABASE_URL: inject('databaseUrl'),
    LOG_LEVEL: 'error',
    ACCESS_TOKEN_SECRET: 'a-secret-for-tests-that-is-43-characters-ok',
    ...env,
  });
}

export interface TestAppOptions {
  /** Variables to change, as in testConfig(). */
  env?: Env;
  /** Swaps providers before the app is built, e.g. a PrismaService that throws. */
  override?: (builder: TestingModuleBuilder) => TestingModuleBuilder;
}

/**
 * The app the end-to-end tests send requests to: built from AppModule and set
 * up by the same setUpApp() as main.ts. It isn't listening: give
 * app.getHttpServer() to supertest, which starts it on a free port for each
 * request and stops it afterwards.
 */
export async function createTestApp(
  options: TestAppOptions = {},
): Promise<INestApplication<App>> {
  let builder = Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(AppConfig)
    .useValue(testConfig(options.env));
  if (options.override) {
    builder = options.override(builder);
  }
  const moduleRef = await builder.compile();

  const app = moduleRef.createNestApplication<INestApplication<App>>({
    bufferLogs: true,
  });
  setUpApp(app);
  await app.init();
  return app;
}
