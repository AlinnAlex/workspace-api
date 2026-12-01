import { ApiResponse, getSchemaPath, type SchemaObject } from '@nestjs/swagger';
import { z } from 'zod';
import { problemDetails } from './problem-details.js';

/**
 * Documents an error answer of a route: its status, when it happens, and its
 * body, a ProblemDetails sent as `application/problem+json`.
 *
 * It documents, and nothing more. It doesn't make the route answer with this
 * status: ProblemDetailsFilter does that, from the errors the service throws.
 * Keep the two in step by hand, and let the e2e tests check the statuses.
 */
export function ApiProblemResponse(
  status: number,
  description: string,
): MethodDecorator & ClassDecorator {
  return ApiResponse({
    status,
    description,
    content: {
      'application/problem+json': {
        schema: { $ref: getSchemaPath('ProblemDetails') },
      },
    },
  });
}

/**
 * The schemas ApiProblemResponse refers to, ProblemDetails and FieldError,
 * for the document's `components`. Nothing adds them on its own, because no
 * route returns a ProblemDetails: the filter writes it.
 */
export function problemDetailsSchemas(): Record<string, SchemaObject> {
  const { definitions } = z.toJSONSchema(problemDetails, {
    target: 'openapi-3.0',
  });
  // Zod points at a named schema with "#/definitions/FieldError"; in an
  // OpenAPI document, named schemas live under "#/components/schemas/".
  const json = JSON.stringify(definitions ?? {}).replaceAll(
    '"#/definitions/',
    '"#/components/schemas/',
  );
  return JSON.parse(json) as Record<string, SchemaObject>;
}