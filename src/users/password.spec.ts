import {
  checkPassword,
  hashPassword,
  passwordMatches,
} from './password.js';

describe('checkPassword', () => {
  it('accepts 12 to 128 characters, whatever they are', () => {
    expect(() => checkPassword('x'.repeat(12))).not.toThrow();
    expect(() => checkPassword('x'.repeat(128))).not.toThrow();
    expect(() => checkPassword('three  small  cats')).not.toThrow();
  });

  it('refuses a shorter one', () => {
    expect(() => checkPassword('x'.repeat(11))).toThrow(
      expect.objectContaining({ field: 'password', code: 'too_short' }),
    );
  });

  it('refuses a longer one', () => {
    expect(() => checkPassword('x'.repeat(129))).toThrow(
      expect.objectContaining({ field: 'password', code: 'too_long' }),
    );
  });
});

describe('hashPassword', () => {
  it('gives a hash that matches the password, and no other', async () => {
    const hash = await hashPassword('three small cats');

    await expect(passwordMatches(hash, 'three small cats')).resolves.toBe(true);
    await expect(passwordMatches(hash, 'three small cat')).resolves.toBe(false);
    await expect(passwordMatches(hash, 'Three small cats')).resolves.toBe(false);
  });

  it('counts every character, spaces at the ends and very late ones too', async () => {
    const long = 'x'.repeat(127);
    const hash = await hashPassword(`${long}a`);

    await expect(passwordMatches(hash, `${long}b`)).resolves.toBe(false);
    await expect(passwordMatches(hash, `${long}a `)).resolves.toBe(false);
  });

  it('gives two people with the same password different hashes', async () => {
    const [first, second] = await Promise.all([
      hashPassword('three small cats'),
      hashPassword('three small cats'),
    ]);

    expect(first).not.toBe(second);
  });

  // The parameters are part of the hash. Weaker ones would pass every other
  // test here, so this one names them.
  it('uses Argon2id with 64 MiB of memory and 3 passes', async () => {
    const hash = await hashPassword('three small cats');

    expect(hash).toMatch(/^\$argon2id\$v=19\$m=65536,t=3,p=4\$/);
  });
});
