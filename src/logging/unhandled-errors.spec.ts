import { Logger } from '@nestjs/common';
import { logUnhandledErrors } from './unhandled.errors.js';

describe('logUnhandledErrors', () => {
  let monitorsBefore: unknown[];

  beforeEach(() => {
    monitorsBefore = process.listeners('uncaughtExceptionMonitor');
  });

  afterEach(() => {
    // Remove only the listener this test added; the test runner has its own.
    for (const listener of process.listeners('uncaughtExceptionMonitor')) {
      if (!monitorsBefore.includes(listener)) {
        process.off('uncaughtExceptionMonitor', listener);
      }
    }
    vi.restoreAllMocks();
  });

  it('logs an unhandled error as fatal, with the error and its origin', () => {
    const fatal = vi
      .spyOn(Logger.prototype, 'fatal')
      .mockImplementation(() => undefined);
    logUnhandledErrors();
    const added = process
      .listeners('uncaughtExceptionMonitor')
      .filter((listener) => !monitorsBefore.includes(listener));
    expect(added).toHaveLength(1);

    // Call the listener as Node would. (process.emit isn't typed for this
    // event, so calling it here fails `npm run typecheck`.)
    const error = new Error('mail provider refused the message');
    added[0]?.(error, 'unhandledRejection');

    expect(fatal).toHaveBeenCalledWith(
      expect.any(String),
      { origin: 'unhandledRejection' },
      error,
    );
  });

  it('only watches: it adds no listener that would keep the process alive', () => {
    const handlersBefore =
      process.listenerCount('uncaughtException') +
      process.listenerCount('unhandledRejection');

    logUnhandledErrors();

    // A listener for either of these events would stop Node from exiting.
    expect(
      process.listenerCount('uncaughtException') +
        process.listenerCount('unhandledRejection'),
    ).toBe(handlersBefore);
  });
});
