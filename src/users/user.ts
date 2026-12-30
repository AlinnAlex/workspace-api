/**
 * A person with an account. Nothing here is secret: the password's hash isn't
 * a field, so code that is handed a User can't leak it.
 */
export interface User {
  id: string;
  /** Lower case, so an address has one spelling. */
  email: string;
  displayName: string;
  createdAt: Date;
}
