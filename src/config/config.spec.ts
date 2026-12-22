import { loadConfig } from './config.js';

// loadConfig takes the environment as a parameter, so these tests pass plain
// objects and never touch process.env.
const valid = {
  PORT: '8080',
  DATABASE_URL: 'postgresql://workspace:workspace@localhost:5433/workspace',
};

describe('loadConfig', () => {
  it('returns typed values from a valid environment', () => {
    expect(loadConfig({ ...valid, LOG_LEVEL: 'debug' })).toEqual({
      port: 8080,
      databaseUrl: valid.DATABASE_URL,
      logLevel: 'debug',
    });
  });

  it('keeps only the variables it knows about', () => {
    const config = loadConfig({ ...valid, HOME: '/home/someone', SHELL: 'bash' });

    expect(Object.keys(config).sort()).toEqual([
      'databaseUrl',
      'logLevel',
      'port',
    ]);
  });

  it('uses port 3000 when PORT is not set or empty', () => {
    expect(loadConfig({ DATABASE_URL: valid.DATABASE_URL }).port).toBe(3000);
    expect(loadConfig({ ...valid, PORT: '' }).port).toBe(3000);
  });

  it.each(['3O00', '0', '70000', '30.5'])('rejects PORT=%s', (port) => {
    expect(() => loadConfig({ ...valid, PORT: port })).toThrow(
      'PORT must be a whole number from 1 to 65535',
    );
  });

  it("logs at level 'log' when LOG_LEVEL is not set or empty", () => {
    expect(loadConfig(valid).logLevel).toBe('log');
    expect(loadConfig({ ...valid, LOG_LEVEL: '' }).logLevel).toBe('log');
  });

  it('rejects a LOG_LEVEL Nest does not know', () => {
    // 'info' is the usual name elsewhere; Nest calls that level 'log'.
    expect(() => loadConfig({ ...valid, LOG_LEVEL: 'info' })).toThrow(
      'LOG_LEVEL must be one of verbose, debug, log, warn, error, fatal',
    );
  });

  it('rejects a missing or empty DATABASE_URL', () => {
    expect(() => loadConfig({ PORT: '8080' })).toThrow(
      'DATABASE_URL is not set',
    );
    expect(() => loadConfig({ ...valid, DATABASE_URL: '' })).toThrow(
      'DATABASE_URL is not set',
    );
  });

  it('rejects a DATABASE_URL that is not a postgresql:// URL', () => {
    for (const url of ['localhost:5433/workspace', 'mysql://root@db/app']) {
      expect(() => loadConfig({ ...valid, DATABASE_URL: url })).toThrow(
        'DATABASE_URL must be a postgresql:// URL',
      );
    }
  });

  it('reports every problem at once', () => {
    expect(() => loadConfig({ PORT: '3O00' })).toThrow(
      [
        'Invalid configuration:',
        '  PORT must be a whole number from 1 to 65535',
        '  DATABASE_URL is not set',
      ].join('\n'),
    );
  });

  it('never puts a value in the error message', () => {
    const secret = 'hunter2';
    let message = '';
    try {
      loadConfig({ ...valid, DATABASE_URL: `mysql://root:${secret}@db/app` });
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }

    expect(message).toContain('DATABASE_URL');
    expect(message).not.toContain(secret);
  });

  it('returns an object nobody can change', () => {
    const config = loadConfig(valid);

    expect(Object.isFrozen(config)).toBe(true);
  });
});
