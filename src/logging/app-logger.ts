import { ConsoleLogger } from '@nestjs/common';
import { currentRequestId } from './request-context.js';

/**
 * Nest's console logger in JSON mode, plus the ID of the request each line was
 * written for. Once main.ts installs it, every `new Logger(...)` in the app
 * and Nest's own logging write through it.
 */
export class AppLogger extends ConsoleLogger {
  protected override getJsonLogObject(
    ...args: Parameters<ConsoleLogger['getJsonLogObject']>
  ): ReturnType<ConsoleLogger['getJsonLogObject']> {
    const line = super.getJsonLogObject(...args);
    const requestId = currentRequestId();
    // Lines written outside a request, such as at startup, have no ID.
    return requestId === undefined ? line : { ...line, requestId };
  }
}

