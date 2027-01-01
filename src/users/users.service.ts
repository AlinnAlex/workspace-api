import { Injectable } from '@nestjs/common';
import { checkEmail } from './email.js';
import { checkPassword, hashPassword } from './password.js';
import { UsersRepository } from './users.repository.js';
import { ConflictError, InvalidInputError } from '../common/errors.js';


export interface RegisterInput {
    email: string;
    displayName: string;
    password: string;
}

const MAX_DISPLAY_NAME_LENGTH = 100;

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
