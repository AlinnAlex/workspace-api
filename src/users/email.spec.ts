import { checkEmail } from './email.js';

describe('checkEmail', () => {
  it('drops spaces at either end and makes it lower case', () => {
    expect(checkEmail('  Dana@Example.com ')).toBe('dana@example.com');
  });

  it.each(['dana+work@example.com', "o'brien@mail.example.co.uk"])(
    'accepts %s',
    (email) => {
      expect(checkEmail(email)).toBe(email);
    },
  );

  it.each(['', '   ', 'dana', '@example.com', 'dana@', 'da na@example.com', 'a@b@c'])(
    'refuses %j',
    (email) => {
      expect(() => checkEmail(email)).toThrow(
        expect.objectContaining({ field: 'email', code: 'invalid_format' }),
      );
    },
  );

  it('refuses more than 254 characters', () => {
    const domain = '@example.com';
    const longest = 'x'.repeat(254 - domain.length) + domain;

    expect(checkEmail(longest)).toBe(longest);
    expect(() => checkEmail(`x${longest}`)).toThrow(
      expect.objectContaining({ field: 'email', code: 'too_long' }),
    );
  });
});
