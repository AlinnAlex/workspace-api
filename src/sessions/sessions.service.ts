import { Injectable } from '@nestjs/common';
import { UsersService } from '../users/users.service.js';
import { hashSessionToken, newSessionToken } from './session-token.js';
import { SessionsRepository } from './sessions.repository.js';
import { Caller } from '../common/caller.js';
import { UnauthenticatedError } from '../common/errors.js';

const SESSION_LENGTH_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export interface SignInInput {
    email: string;
    password: string;
}

/** The one time anybody sees the token. */
export interface StartedSession {
    token: string;
    expiresAt: Date;
}

/** Signing in, and knowing afterwards who is calling. */
@Injectable()
export class SessionsService {
    constructor(
        private readonly repository: SessionsRepository,
        private readonly users: UsersService,
    ) { }

    /** Throws UnauthenticatedError if the email or the password is wrong. */
    async signIn({ email, password }: SignInInput): Promise<StartedSession> {
        const userId = await this.users.checkCredentials(email, password);

        const token = newSessionToken();
        const expiresAt = new Date(Date.now() + SESSION_LENGTH_MS);
        await this.repository.create({
            tokenHash: hashSessionToken(token),
            userId,
            expiresAt,
        });
        return { token, expiresAt };
    }

    /** Who this token belongs to. Throws UnauthenticatedError if nobody. */
    async findCaller(token: string): Promise<Caller> {
        const session = await this.repository.findByTokenHash(
            hashSessionToken(token),
        );
        if (session === null || session.expiresAt <= new Date()) {
            throw new UnauthenticatedError('the session has ended: sign in again');
        }
        return { userId: session.userId, expiresAt: session.expiresAt };
    }

}
