import {
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { bearerToken } from '../common/bearer-token.js';
import type { RequestWithCaller } from '../common/caller.js';
import { UnauthenticatedError } from '../common/errors.js';
import { AccessTokensService } from './access-tokens.service.js';

/**
 * Lets a request through only if it carries a good access token, and notes on
 * the request who is calling. It reads the token and asks nobody.
 */
@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(private readonly accessTokens: AccessTokensService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithCaller>();
    const token = bearerToken(request.headers.authorization);
    if (token === null) {
      throw new UnauthenticatedError('this needs an access token');
    }
    request.caller = await this.accessTokens.findCaller(token);
    return true;
  }
}
