import { BadRequestException } from "@nestjs/common";
import z from "zod";
import { INVALID_INPUT_CODES, InvalidInputCode } from "./errors.js";

/** One wrong value in the request. */
export const fieldError = z
  .object({
    pointer: z.string().meta({
      description: 'Where the value is in the body, as a JSON Pointer.',
      example: '#/name',
    }),
    code: z.string().meta({
      description:
        "Why the value is wrong, for the client to show its own message. More codes may be added: show `detail` for one you don't know.",
      'x-extensible-enum': INVALID_INPUT_CODES,
    }),
    detail: z.string(),
  })
  .meta({ id: 'FieldError' });
export type FieldError = z.infer<typeof fieldError>;

/**
 * The body of every error response: Problem Details (RFC 9457), sent as
 * `application/problem+json`. `type`, `title`, `status` and `detail` are the
 * RFC's members; `errors` and `requestId` are this API's own (SPEC section 13).
 * A schema, like a response's, so the OpenAPI document can describe it.
 */
export const problemDetails = z
  .object({
    type: z.string().meta({
      description:
        'What kind of problem. "about:blank": the status code says it all.',
    }),
    title: z.string().meta({
      description: 'The status code\'s standard phrase, such as "Not Found".',
    }),
    status: z.int().min(100).max(599).meta({
      description: "The same number as the response's status code.",
    }),
    detail: z.string().optional().meta({
      description:
        "What went wrong this time, written for the client's developer.",
    }),
    errors: z.array(fieldError).optional().meta({
      description: 'Each value in the request that is wrong, and where it is.',
    }),
    requestId: z.string().optional().meta({
      description:
        'The ID of this request in the logs, to quote in a bug report.',
    }),
  })
  .meta({ id: 'ProblemDetails' });
export type ProblemDetails = z.infer<typeof problemDetails>;

/**
 * One problem a schema found: a message, and the path to the value. Zod's
 * issues have this shape, like those of every Standard Schema library.
 */
export interface SchemaIssue {
  readonly message: string;
  /** Zod's reason, such as "invalid_type". Standard Schema doesn't require one. */
  readonly code?: unknown;
  readonly path?: ReadonlyArray<PropertyKey | { readonly key: PropertyKey }>;
}

/**
 * Thrown by the validation pipe when a request doesn't match its schema.
 * Unlike the pipe's default exception, it keeps each problem together with
 * where it is. It's still a BadRequestException, so it answers 400 even in an
 * app without ProblemDetailsFilter.
 */
export class RequestValidationException extends BadRequestException {
  readonly errors: FieldError[];

  constructor(issues: readonly SchemaIssue[]) {
    super('One or more values in the request are not valid.');
    this.errors = issues.map((issue) => ({
      pointer: toPointer(
        (issue.path ?? []).map((segment) =>
          typeof segment === 'object' ? segment.key : segment,
        ),
      ),
      code: toCode(issue),
      detail: issue.message
    }));
  }
}

/**
 * The JSON Pointer (RFC 6901) to a value, written as a URI fragment:
 * ["name"] -> "#/name", ["members", 0] -> "#/members/0", and [] -> "#", the
 * whole body. "~" and "/" in a key become "~0" and "~1", and encodeURIComponent
 * percent-encodes the rest, so a space can't break the URI.
 */
export function toPointer(path: readonly PropertyKey[]): string {
  const segments = path.map((key) =>
    encodeURIComponent(String(key).replaceAll('~', '~0').replaceAll('/', '~1')),
  );
  return ['#', ...segments].join('/');
}

/**
 * The API's code for a schema's issue. The codes are this API's own: Zod's
 * can change when Zod does, and a client would see the change. Request
 * schemas check only types, so "invalid_type" is the one they give; anything
 * else is "invalid".
 */
function toCode(issue: SchemaIssue): InvalidInputCode {
  return issue.code === 'invalid_type' ? 'invalid_type' : 'invalid';
}

