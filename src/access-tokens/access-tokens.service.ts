import { Injectable } from '@nestjs/common';
import { errors, jwtVerify, SignJWT, type JWTPayload } from 'jose';
import type { Caller } from '../common/caller.js';
import { UnauthenticatedError } from '../common/errors.js';
import { AppConfig } from '../config/config.js';

const ACCESS_TOKEN_LIFETIME_S = 15 * 60; // 15 minutes
const ALGORITHM = 'HS256';
const NOT_VALID = 'the access token is not valid, or has expired: get a new one';

export interface IssuedAccessToken {
  accessToken: string;
  expiresAt: Date;
}

/** Makes access tokens, and checks them. */
@Injectable()
export class AccessTokensService {
  private readonly key: Uint8Array;

  constructor(config: AppConfig) {
    this.key = new TextEncoder().encode(config.accessTokenSecret);
  }

  /**
   * A token that says "this is that user", for the next 15 minutes. Anybody who
   * holds it can read it, so it says nothing else.
   */
  async issue(userId: string): Promise<IssuedAccessToken> {
    const exp = Math.floor(Date.now() / 1000) + ACCESS_TOKEN_LIFETIME_S;
    const accessToken = await new SignJWT({ sub: userId, exp })
      .setProtectedHeader({ alg: ALGORITHM })
      .sign(this.key);
    return { accessToken, expiresAt: new Date(exp * 1000) };
  }

  /** Who this token belongs to. Throws UnauthenticatedError if it's no good. */
  async findCaller(token: string): Promise<Caller> {
    const { sub, exp } = await this.verify(token);
    // The library checks an end that is there. It doesn't mind a missing one.
    if (sub === undefined || exp === undefined) {
      throw new UnauthenticatedError(NOT_VALID);
    }
    return { userId: sub, expiresAt: new Date(exp * 1000) };
  }

  /** What the token says, once we know that we said it and it hasn't ended. */
  private async verify(token: string): Promise<JWTPayload> {
    try {
      const { payload } = await jwtVerify(token, this.key, {
        // We decide how it must be signed. The token can't choose.
        algorithms: [ALGORITHM],
      });
      return payload;
    } catch (error) {
      if (error instanceof errors.JOSEError) {
        throw new UnauthenticatedError(NOT_VALID);
      }
      throw error;
    }
  }
}
