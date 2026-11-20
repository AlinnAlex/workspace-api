/**
 * Injection token for the database connection string. A string has no class
 * Nest could look it up by, so we give it a unique name.
 */
export const DATABASE_URL = Symbol('DATABASE_URL');
