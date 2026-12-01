import { asError, InvalidInputError } from './errors.js';

describe('asError', () => {
  it('returns an Error as it is', () => {
    const error = new TypeError('x is undefined');

    expect(asError(error)).toBe(error);
  });

  it('wraps a thrown string, keeping it as the cause', () => {
    const wrapped = asError('mailbox full');

    expect(wrapped).toBeInstanceOf(Error);
    expect(wrapped.message).toBe('a value that is not an Error was thrown');
    expect(wrapped.cause).toBe('mailbox full');
  });

  it('wraps a thrown object without keeping it, since it could hold anything', () => {
    const wrapped = asError({ code: 42, password: 'hunter2' });

    expect(wrapped).toBeInstanceOf(Error);
    expect(wrapped.cause).toBeUndefined();
  });

  it("doesn't keep a BigInt, which JSON can't write", () => {
    expect(asError(10n).cause).toBeUndefined();
  });
});

describe('InvalidInputError', () => {
  it('carries the input it is about and why, as a code', () => {
    const error = new InvalidInputError(
      'slug "admin" is reserved',
      'slug',
      'reserved',
    );

    expect(error).toMatchObject({
      message: 'slug "admin" is reserved',
      field: 'slug',
      code: 'reserved',
    });
  });

  it('is "invalid" when the thrower names no reason', () => {
    expect(new InvalidInputError('not allowed').code).toBe('invalid');
  });
});
