import { Logger } from '@nestjs/common';

const logger = new Logger('Process');

/**
 * Logs an error that nothing handled, as one JSON line, just before Node ends
 * the process. It only watches: the process still exits, as it would without
 * this listener.
 */
export function logUnhandledErrors(): void {
  process.on('uncaughtExceptionMonitor', (error, origin) => {
    logger.fatal('unhandled error, exiting', { origin }, error);
  });
}