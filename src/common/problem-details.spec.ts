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
      { message: 'expected string', path: ['name'] },
      { message: 'expected string', path: [{ key: 'slug' }] },
      { message: 'expected object' },
    ]);

    expect(exception.errors).toEqual([
      { pointer: '#/name', detail: 'expected string' },
      { pointer: '#/slug', detail: 'expected string' },
      { pointer: '#', detail: 'expected object' },
    ]);
  });

  it('is a 400 even where no filter turns it into Problem Details', () => {
    expect(new RequestValidationException([]).getStatus()).toBe(400);
  });
});
