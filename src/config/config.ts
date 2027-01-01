import type { LogLevel } from '@nestjs/common';
import { z } from 'zod';

/**
 * The app's configuration: read from the environment once, at startup, and
 * checked before anything else runs.
 *
 * An abstract class rather than an interface, because an interface is gone at
 * runtime and Nest needs a real value to use as the injection token. Ask for
 * it with `constructor(config: AppConfig)`.
 */
export abstract class AppConfig {
  /** The TCP port the HTTP server listens on. */
  abstract readonly port: number;
  /** Postgres connection string. It contains the password: never log it. */
  abstract readonly databaseUrl: string;
  /** The least severe level that gets logged; every level above it does too. */
  abstract readonly logLevel: LogLevel;
    /** Signs the access tokens. Whoever has it can be anybody: never log it. */
  abstract readonly accessTokenSecret: string;

}

// The message for a variable that's missing, or for one that's set but wrong.
// It names the problem, never the value: the value may be a secret.
const problem = (wrong: string) => (issue: { input: unknown }) =>
  issue.input === undefined ? 'is not set' : wrong;

// What the environment must contain. Every value in process.env is a string,
// so the schema also converts each one to the type the app uses.
const envSchema = z.object({
  PORT: z.coerce
    .number({ error: problem('must be a whole number from 1 to 65535') })
    .int()
    .min(1)
    .max(65535)
    .default(3000),
  DATABASE_URL: z.url({
    protocol: /^postgres(ql)?$/,
    error: problem('must be a postgresql:// URL'),
  }),
  // Nest's level names, least severe first. 'log' is what other loggers call
  // 'info'.
  LOG_LEVEL: z
    .enum(['verbose', 'debug', 'log', 'warn', 'error', 'fatal'], {
      error: problem('must be one of verbose, debug, log, warn, error, fatal'),
    })
    .default('log'),
    // 32 random bytes are 43 characters in base64url. No default: everybody who
  // reads this repository would know it.
  ACCESS_TOKEN_SECRET: z
    .string({ error: problem('must be at least 43 characters') })
    .min(43, { error: 'must be at least 43 characters' }),

});

/**
 * Checks `env` and returns the typed configuration, or throws one error that
 * lists every problem. Takes the environment as a parameter, so tests can pass
 * a plain object instead of changing process.env.
 */
export function loadConfig(env: Record<string, string | undefined>): AppConfig {
  // `PORT=` in a .env file gives an empty string, not a missing variable.
  // Treat both the same way.
  const present = Object.fromEntries(
    Object.entries(env).filter(([, value]) => value !== ''),
  );

  const result = envSchema.safeParse(present);
  if (!result.success) {
    const lines = result.error.issues.map(
      (issue) => `  ${issue.path.join('.')} ${issue.message}`,
    );
    throw new Error(`Invalid configuration:\n${lines.join('\n')}`);
  }

  return Object.freeze({
    port: result.data.PORT,
    databaseUrl: result.data.DATABASE_URL,
    logLevel: result.data.LOG_LEVEL,
    accessTokenSecret: result.data.ACCESS_TOKEN_SECRET,

  });
}
