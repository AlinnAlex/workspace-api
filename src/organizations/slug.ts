import { InvalidInputError } from '../common/errors.js';

// Paths the web client uses. An organization with one of these slugs would
// make its pages unreachable.
const RESERVED_SLUGS = new Set([
  'admin',
  'api',
  'login',
  'new',
  'settings',
  'signup',
]);
const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const MIN_LENGTH = 3;
const MAX_LENGTH = 48;

/** Makes a slug from a name: "Școala Mea" -> "scoala-mea". */
export function deriveSlug(name: string): string {
  return name
    .normalize('NFKD') // "Ș" -> "S" + a combining comma below
    .replace(/[\u0300-\u036f]/g, '') // drop the combining marks
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, MAX_LENGTH)
    .replace(/^-+|-+$/g, '');
}

/** Throws InvalidInputError unless `slug` may be an organization's slug. */
export function checkSlug(slug: string): void {
  if (
    slug.length < MIN_LENGTH ||
    slug.length > MAX_LENGTH ||
    !SLUG_PATTERN.test(slug)
  ) {
    throw new InvalidInputError(
      `slug must be ${MIN_LENGTH} to ${MAX_LENGTH} lowercase letters, digits and single dashes`,
      'slug',
      'invalid_format',
    );

  }
    if (RESERVED_SLUGS.has(slug)) {
    throw new InvalidInputError(
      `slug "${slug}" is reserved`,
      'slug',
      'reserved',
    );
  }
}
