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

/** We don't know who is calling: no valid token, or a wrong email or password. */
export class UnauthenticatedError extends DomainError {}


/**
 * Why a value is wrong, as a word a program can compare: a client shows its
 * own message for each one. Part of the API's contract: a
 * code can be added, never renamed or removed.
 */
export const INVALID_INPUT_CODES = [
  'invalid_type',
  'blank',
  'too_long',
  'too_short',
  'invalid_format',
  'reserved',
  'invalid',
] as const;
export type InvalidInputCode = (typeof INVALID_INPUT_CODES)[number];

/** A value breaks one of the product's rules, such as a reserved slug. */
export class InvalidInputError extends DomainError {
  /**
   * `field` names the input the rule is about, the way the use case names it
   * ("name", "slug"), so a client can show the message next to that input.
   * `code` says which rule it broke.
   */
  constructor(
    message: string,
    readonly field?: string,
    readonly code: InvalidInputCode = 'invalid',
  ) {
    super(message);
  }
}

/**
 * An Error for anything thrown. JavaScript lets code throw any value; this
 * wraps whatever isn't an Error, so a log line always has a name, a message
 * and a stack.
 */
export function asError(value: unknown): Error {
  if (value instanceof Error) {
    return value;
  }
  // A thrown string, number or boolean is kept as the `cause`, which the
  // logger prints. Anything else is not: the logger would print a whole
  // object, which could hold anything, a password included.
  const isPlainValue =
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean';
  return new Error(
    'a value that is not an Error was thrown',
    isPlainValue ? { cause: value } : undefined,
  );
}

