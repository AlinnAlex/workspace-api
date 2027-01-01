import { hashSessionToken, newSessionToken } from './session-token.js';

describe('newSessionToken', () => {
  it('is 32 random bytes, in characters that fit in a header', () => {
    const token = newSessionToken();

    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(Buffer.from(token, 'base64url')).toHaveLength(32);
  });

  it('is different every time', () => {
    const tokens = new Set(Array.from({ length: 100 }, newSessionToken));

    expect(tokens.size).toBe(100);
  });
});

describe('hashSessionToken', () => {
  it('gives the same hash for the same token, so a session can be found by it', () => {
    const token = newSessionToken();

    expect(hashSessionToken(token)).toBe(hashSessionToken(token));
  });

  it("doesn't contain the token", () => {
    const token = newSessionToken();

    expect(hashSessionToken(token)).not.toContain(token);
  });

  // The hashes are in the table. Another function here, and every session
  // anybody has open stops working.
  it('is SHA-256, in hex', () => {
    expect(hashSessionToken('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});
