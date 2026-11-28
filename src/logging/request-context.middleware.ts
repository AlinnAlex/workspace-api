import { Injectable, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { runWithRequestContext } from './request-context.js';

/**
 * Gives every request an ID and runs the rest of the request inside a context
 * that holds it, so every line logged for this request carries the same ID.
 * Registered before any other middleware.
 */
@Injectable()
export class RequestContextMiddleware implements NestMiddleware {
  use(_req: Request, res: Response, next: NextFunction): void {
    const requestId = randomUUID();
    // Sent back to the client, so a bug report can quote it.
    res.setHeader('X-Request-Id', requestId);
    runWithRequestContext({ requestId }, next);
  }
}
