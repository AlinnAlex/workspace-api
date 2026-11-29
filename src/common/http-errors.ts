import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { ConflictError, InvalidInputError, NotFoundError } from './errors.js';

/**
 * Translates a service's error into the HTTP exception that reports it.
 * Anything else comes back unchanged, so an unexpected error still ends as a
 * 500 and is logged as one.
 */
export function toHttpException(error: unknown): unknown {
  if (error instanceof NotFoundError) {
    return new NotFoundException(error.message);
  }
  if (error instanceof ConflictError) {
    return new ConflictException(error.message);
  }
  if (error instanceof InvalidInputError) {
    return new BadRequestException(error.message);
  }
  return error;
}
