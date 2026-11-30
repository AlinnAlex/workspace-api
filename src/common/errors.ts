/**
 * An outcome of a use case that isn't success but isn't a bug either: the
 * organization doesn't exist, the slug is taken, a value breaks a rule.
 *
 * Services throw these. They say what went wrong in the product's words and
 * carry no HTTP status, because a service doesn't know who called it. Each
 * entry point reports them its own way: over HTTP, ProblemDetailsFilter turns
 * them into a status code and an error body; a CLI command prints the message
 * and returns an exit code.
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
export class InvalidInputError extends DomainError {
  /**
   * `field` names the input the rule is about, the way the use case names it
   * ("name", "slug"), so a client can show the message next to that input.
   */
  constructor(
    message: string,
    readonly field?: string,
  ) {
    super(message);
  }
}

