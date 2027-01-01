import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

/** Who sent this request, as a guard found out from the token. */
export interface Caller {
  userId: string;
  /** When that token stops working. */
  expiresAt: Date;
}

/** A request a guard has looked at. */
export interface RequestWithCaller extends Request {
  caller?: Caller;
}

/** Hands the caller to a handler: `@CurrentCaller() caller: Caller`. */
export const CurrentCaller = createParamDecorator(
  (_data: unknown, context: ExecutionContext): Caller => {
    const { caller } = context.switchToHttp().getRequest<RequestWithCaller>();
    if (caller === undefined) {
      // Our mistake, not the client's, so it should be a 500.
      throw new Error('@CurrentCaller() needs a guard that finds the caller');
    }
    return caller;
  },
);
