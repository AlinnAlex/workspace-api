import { Injectable } from '@nestjs/common';
import { checkEmail } from './email.js';
import { checkPassword, hashPassword, passwordMatches } from './password.js';
import { UsersRepository } from './users.repository.js';
import {
    ConflictError,
    InvalidInputError,
    NotFoundError,
    UnauthenticatedError,
} from '../common/errors.js';
import { User } from './user.js';



export interface RegisterInput {
    email: string;
    displayName: string;
    password: string;
}

const MAX_DISPLAY_NAME_LENGTH = 100;
const WRONG_CREDENTIALS = 'the email or password is wrong';


/** What the product does with accounts, one method per use case. */
@Injectable()
export class UsersService {
    constructor(private readonly repository: UsersRepository) { }

    /**
   * Creates an account, unless the email already has one. It doesn't tell the
   * caller which of the two happened: a visitor could use that to find out who
   * has an account.
   *
   * Throws InvalidInputError if a value breaks a rule.
   */
    async register(input: RegisterInput): Promise<void> {
        const email = checkEmail(input.email);
        const displayName = checkDisplayName(input.displayName);
        checkPassword(input.password);

        // Always hash, before we know whether the email is taken. Hashing is the
        // slow part, so skipping it would answer faster and give the secret away.
        const passwordHash = await hashPassword(input.password);
        try {
            await this.repository.create({ email, displayName, passwordHash });
        } catch (error) {
            if (!(error instanceof ConflictError)) {
                throw error;
            }
            // The email has an account. It stays as it was, and we say nothing.
        }
    }

    /**
        * Whose account it is, if the password is right. Throws
        * UnauthenticatedError if not, without saying whether the email or the
        * password was wrong.
        */
    async checkCredentials(email: string, password: string): Promise<string> {
        const credentials = await this.repository.findCredentials(checkEmail(email));
        if (credentials === null) {
            // There's nothing to compare with, but do the slow part anyway. An
            // answer that comes back at once says "no account with this email".
            await hashPassword(password);
            throw new UnauthenticatedError(WRONG_CREDENTIALS);
        }
        if (!(await passwordMatches(credentials.passwordHash, password))) {
            throw new UnauthenticatedError(WRONG_CREDENTIALS);
        }
        return credentials.userId;
    }

    /** Throws NotFoundError if no user has this ID. */
    async findById(id: string): Promise<User> {
        const user = await this.repository.findById(id);
        if (user === null) {
            throw new NotFoundError('this user does not exist');
        }
        return user;
    }
}

function checkDisplayName(displayName: string): string {
    const trimmed = displayName.trim();
    const message = `displayName must be 1 to ${MAX_DISPLAY_NAME_LENGTH} characters`;
    if (trimmed.length === 0) {
        throw new InvalidInputError(message, 'displayName', 'blank');
    }
    if (trimmed.length > MAX_DISPLAY_NAME_LENGTH) {
        throw new InvalidInputError(message, 'displayName', 'too_long');
    }
    return trimmed;
}
