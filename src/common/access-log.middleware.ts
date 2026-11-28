import { Injectable, Logger, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { bindToRequestContext } from '../logging/request-context.js';

/**
 * Writes one line per request: method, path, status code and duration.
 *
 * It's middleware, not an interceptor, because middleware runs for every
 * request: also the ones a guard rejects, that fail validation, or that match
 * no route at all. Those are the requests you most want to see.
 */
@Injectable()
export class AccessLogMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(req: Request, res: Response, next: NextFunction): void {
    const start = performance.now();

    // Bound to this request's context, so the line carries the request ID
    // even when the network calls it (a client that hung up), not our code.
    const logFinished = bindToRequestContext(() => {
      this.logger.log('request finished', {
        method: req.method,
        // The path without the query string: queries can carry tokens.
        path: req.originalUrl.split('?')[0],
        status: res.writableFinished ? res.statusCode : 'aborted',
        durationMs: Math.round(performance.now() - start),
      });
    });

    // 'close' fires once the response is over, whether it was sent in full
    // or the client went away first (then writableFinished is false).
    res.on('close', logFinished);

    next();
  }
}

