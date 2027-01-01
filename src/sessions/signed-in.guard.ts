import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { UnauthenticatedError } from '../common/errors.js';
import type { RequestWithCaller } from './caller.js';
import { SessionsService } from './sessions.service.js';

/**
 * Lets a request through only if it carries the token of a session that hasn't
 * ended, and notes on the request who is calling.
 */
@Injectable()
export class SignedInGuard implements CanActivate {
  constructor(private readonly sessions: SessionsService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithCaller>();
    const token = bearerToken(request.headers.authorization);
    if (token === null) {
      throw new UnauthenticatedError('this needs a token: sign in first');
    }
    request.caller = await this.sessions.findCaller(token);
    return true;
  }
}

/** The token in "Bearer <token>", or null if the header isn't that. */
function bearerToken(header: string | undefined): string | null {
  const [scheme, token] = header?.split(' ') ?? [];
  return scheme?.toLowerCase() === 'bearer' && token ? token : null;
}
