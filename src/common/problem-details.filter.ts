import {
  Catch,
  HttpException,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Response } from 'express';
import { STATUS_CODES } from 'node:http';
import { currentRequestId } from '../logging/request-context.js';
import { asError, ConflictError, InvalidInputError, NotFoundError, UnauthenticatedError } from './errors.js';
import {
  RequestValidationException,
  toPointer,
  type FieldError,
  type ProblemDetails,
} from './problem-details.js';

/**
 * The one place that turns an error into an HTTP response. Every error that
 * leaves a handler, a pipe, a guard or middleware ends here, and every error
 * response has the same shape: Problem Details (RFC 9457).
 *
 * A 4xx tells the client what it did wrong. A 5xx is our problem, not the
 * client's: the response says nothing about it, and the log gets the details.
 */
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const body = {
      ...this.toProblem(exception),
      // The same ID the logs and the X-Request-Id header carry.
      requestId: currentRequestId(),
    };
    const response = host.switchToHttp().getResponse<Response>();
    if (body.status === 401) {
      // HTTP asks for this on every 401: what to send to be let in.
      response.set('WWW-Authenticate', 'Bearer');
    }
    response
      .status(body.status)
      .type('application/problem+json')
      .json(body);
  }


  private toProblem(exception: unknown): ProblemDetails {
    // The service's answers: the product's own words, and for a broken rule,
    // the input it is about.
    if (exception instanceof NotFoundError) {
      return problem(404, exception.message);
    }
    if (exception instanceof ConflictError) {
      return problem(409, exception.message);
    }
    if (exception instanceof InvalidInputError) {
      const errors = exception.field
        ? [{
          pointer: toPointer([exception.field]),
          code: exception.code,
          detail: exception.message
        }]
        : undefined;
      return problem(400, exception.message, errors);
    }

    // The request didn't match its schema: every problem, with where it is.
    if (exception instanceof RequestValidationException) {
      return problem(400, exception.message, exception.errors);
    }

    // Nest's own refusals: an unknown route, a guard's no, a ParseIntPipe.
    // Their messages are written for clients ("Cannot GET /nope").
    if (exception instanceof HttpException && exception.getStatus() < 500) {
      return problem(exception.getStatus(), exception.message);
    }

    if (exception instanceof UnauthenticatedError) {
      return problem(401, exception.message);
    }


    // Anything else is a bug or an outage. Its message was written for us,
    // and can name files, tables, hosts or values from the request, so it goes
    // to the log only. A DomainError with no branch above lands here too:
    // that's a bug in this filter, not the client's fault.
    this.logger.error('unexpected error', asError(exception));
    return problem(
      500,
      'Something went wrong on our side. If it keeps happening, contact support with the request ID.',
    );
  }
}

/**
 * A problem whose type is "about:blank": the status code says what kind of
 * problem it is, so the title is the status code's own phrase (RFC 9457 4.2.1).
 */
function problem(
  status: number,
  detail: string,
  errors?: FieldError[],
): ProblemDetails {
  return {
    type: 'about:blank',
    title: STATUS_CODES[status] ?? 'Error',
    status,
    detail,
    ...(errors && { errors }),
  };
}


