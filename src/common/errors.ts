/**
 * An outcome of a use case that isn't success but isn't a bug either: the
 * organization doesn't exist, the slug is taken, a value breaks a rule.
 *
 * Services throw these. They say what went wrong in the product's words and
 * carry no HTTP status, because a service doesn't know who called it. Each
 * entry point reports them its own way: a controller as a status code, a CLI
 * command as a message and an exit code.
 */
export abstract class DomainError extends Error {
  constructor(message: string) {
    super(message);
    // "NotFoundError" rather than "Error" in logs and stack traces.
    this.name = new.target.name;
  }
}

/** The thing the caller asked for doesn't exist. */
export class NotFoundError extends DomainError {}

/** The action clashes with what already exists, such as a taken slug. */
export class ConflictError extends DomainError {}

/** A value breaks one of the product's rules, such as a reserved slug. */
export class InvalidInputError extends DomainError {}
