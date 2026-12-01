import { RequestValidationException, toPointer } from './problem-details.js';

describe('toPointer', () => {
  it('points at the whole body for an empty path', () => {
    expect(toPointer([])).toBe('#');
  });

  it('points at a field', () => {
    expect(toPointer(['name'])).toBe('#/name');
  });

  it('points into nested objects and arrays', () => {
    expect(toPointer(['members', 0, 'email'])).toBe('#/members/0/email');
  });

  it('escapes "~" and "/" inside a key (RFC 6901)', () => {
    expect(toPointer(['a/b', 'm~n'])).toBe('#/a~1b/m~0n');
  });

  it('percent-encodes what a URI fragment cannot hold', () => {
    expect(toPointer(['first name'])).toBe('#/first%20name');
  });
});

describe('RequestValidationException', () => {
  it('keeps every issue with the pointer to its value', () => {
    const exception = new RequestValidationException([
      { message: 'expected string', path: ['name'], code: 'invalid_type' },
      {
        message: 'expected string',
        path: [{ key: 'slug' }],
        code: 'invalid_type',
      },
      { message: 'expected object', code: 'invalid_type' },
    ]);

    expect(exception.errors).toEqual([
      { pointer: '#/name', code: 'invalid_type', detail: 'expected string' },
      { pointer: '#/slug', code: 'invalid_type', detail: 'expected string' },
      { pointer: '#', code: 'invalid_type', detail: 'expected object' },
    ]);
  });

  it("answers with the API's own codes, not the schema library's", () => {
    // Zod's codes can change with Zod; this API's codes can't (SPEC section 13).
    const exception = new RequestValidationException([
      { message: 'too small', path: ['name'], code: 'too_small' },
      { message: 'no code at all', path: ['slug'] },
    ]);

    expect(exception.errors).toEqual([
      { pointer: '#/name', code: 'invalid', detail: 'too small' },
      { pointer: '#/slug', code: 'invalid', detail: 'no code at all' },
    ]);
  });

  it('is a 400 even where no filter turns it into Problem Details', () => {
    expect(new RequestValidationException([]).getStatus()).toBe(400);
  });
});
