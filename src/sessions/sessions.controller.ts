import { Body, Controller, Get, HttpCode, Post, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse } from '@nestjs/swagger';
import type { Response } from 'express';
import { ApiProblemResponse } from '../common/api-problem-response.js';
import {
    AccessTokenResponse,
    accessTokenResponse,
    newSessionResponse,
    SessionResponse,
    sessionResponse,
    signInBody,
    toAccessTokenResponse,
    toNewSessionResponse,
    toSessionResponse,
    type NewSessionResponse,
    type SignInBody,
} from './sessions.dto.js';
import { SessionsService } from './sessions.service.js';
import { type Caller, CurrentCaller } from '../common/caller.js';
import { SignedInGuard } from './signed-in.guard.js';
import { UsersService } from '../users/users.service.js';
import { AccessTokensService } from '../access-tokens/access-tokens.service.js';

@Controller('sessions')
export class SessionsController {
    constructor(
        private readonly sessions: SessionsService,
        private readonly users: UsersService,
        private readonly accessTokens: AccessTokensService,
    ) { }

    /** Signs in: 201 with the token of a new session. */
    @Post()
    @ApiCreatedResponse({
        description: 'The new session.',
        standardSchema: newSessionResponse,
        headers: {
            Location: {
                description: 'The URL of the session, for whoever sends its token.',
                schema: { type: 'string', example: '/sessions/current' },
            },
        },
    })
    @ApiProblemResponse(
        400,
        'A value in the body is missing, of the wrong type, or not an email address.',
    )
    @ApiProblemResponse(
        401,
        "The email or the password is wrong. The answer doesn't say which.",
    )
    async signIn(
        @Body({ schema: signInBody }) body: SignInBody,
        @Res({ passthrough: true }) response: Response,
    ): Promise<NewSessionResponse> {
        const session = await this.sessions.signIn(body);
        response.location('/sessions/current');
        return toNewSessionResponse(session);
    }
    /** Who is signed in with the token this request carries. */
    @Get('current')
    @UseGuards(SignedInGuard)
    @ApiBearerAuth()
    @ApiOkResponse({
        description: 'The session.',
        standardSchema: sessionResponse,
    })
    @ApiProblemResponse(401, 'No token, or one whose session has ended.')
    async current(@CurrentCaller() caller: Caller): Promise<SessionResponse> {
        const user = await this.users.findById(caller.userId);
        return toSessionResponse(user, caller);
    }

    /**
     * An access token for whoever is signed in. 200 and not 201: nothing was
     * created here that anybody could look up later.
     */
    @Post('current/access-token')
    @HttpCode(200)
    @UseGuards(SignedInGuard)
    @ApiBearerAuth()
    @ApiOkResponse({
        description: 'An access token, good for 15 minutes.',
        standardSchema: accessTokenResponse,
    })
    @ApiProblemResponse(401, 'No token, or one whose session has ended.')
    async accessToken(@CurrentCaller() caller: Caller): Promise<AccessTokenResponse> {
        return toAccessTokenResponse(await this.accessTokens.issue(caller.userId));
    }


}
