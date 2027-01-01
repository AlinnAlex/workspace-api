import { createHmac } from 'node:crypto';
import { UnauthenticatedError } from '../common/errors.js';
import { loadConfig } from '../config/config.js';
import { AccessTokensService } from './access-tokens.service.js';

const SECRET = 'a-secret-for-tests-that-is-43-characters-ok';
const DANA = '01941f29-7c00-7000-8000-000000000001';
const BOB = '01941f29-7c00-7000-8000-000000000002';

// A token is three pieces of text, so a test can put one together by hand:
// the good ones, and the ones an attacker would send.
const encode = (value: unknown) =>
  Buffer.from(JSON.stringify(value)).toString('base64url');
const decode = (piece = '') =>
  JSON.parse(Buffer.from(piece, 'base64url').toString()) as unknown;
const sign = (text: string, secret: string, hash = 'sha256') =>
  createHmac(hash, secret).update(text).digest('base64url');

interface Forgery {
  header?: object;
  payload?: object;
  secret?: string;
  hash?: string;
}

const secondsFromNow = (seconds: number) =>
  Math.floor(Date.now() / 1000) + seconds;

/** A token the service accepts, unless the test says what is different. */
function aToken({
  header = { alg: 'HS256' },
  payload = { sub: DANA, exp: secondsFromNow(60) },
  secret = SECRET,
  hash,
}: Forgery = {}): string {
  const text = `${encode(header)}.${encode(payload)}`;
  return `${text}.${sign(text, secret, hash)}`;
}

describe('AccessTokensService', () => {
  const service = new AccessTokensService(
    loadConfig({
      DATABASE_URL: 'postgresql://nobody@localhost/nothing',
      ACCESS_TOKEN_SECRET: SECRET,
    }),
  );

  describe('issue', () => {
    it('gives a token that says who is calling', async () => {
      const { accessToken, expiresAt } = await service.issue(DANA);

      await expect(service.findCaller(accessToken)).resolves.toEqual({
        userId: DANA,
        expiresAt,
      });
    });

    it('lasts 15 minutes', async () => {
      const before = secondsFromNow(15 * 60) * 1000;
      const { expiresAt } = await service.issue(DANA);
      const after = secondsFromNow(15 * 60) * 1000;

      expect(expiresAt.getTime()).toBeGreaterThanOrEqual(before);
      expect(expiresAt.getTime()).toBeLessThanOrEqual(after);
    });

    // Everybody who holds the token can read it. Something new in here is
    // something new that we tell them.
    it('says the user ID and the end, and nothing else', async () => {
      const { accessToken, expiresAt } = await service.issue(DANA);

      expect(decode(accessToken.split('.')[1])).toEqual({
        sub: DANA,
        exp: expiresAt.getTime() / 1000, // seconds, as the standard says
      });
    });
  });

  describe('findCaller', () => {
    it('accepts a token signed with our key', async () => {
      await expect(service.findCaller(aToken())).resolves.toMatchObject({
        userId: DANA,
      });
    });

    it('refuses a token whose text was changed', async () => {
      const { accessToken } = await service.issue(BOB);
      const [header, , signature] = accessToken.split('.');
      const payload = encode({ sub: DANA, exp: secondsFromNow(60) });

      await expect(
        service.findCaller(`${header}.${payload}.${signature}`),
      ).rejects.toThrow(UnauthenticatedError);
    });

    it('refuses a token that says it needs no signature', async () => {
      const text = `${encode({ alg: 'none' })}.${encode({
        sub: DANA,
        exp: secondsFromNow(60),
      })}`;

      await expect(service.findCaller(`${text}.`)).rejects.toThrow(
        UnauthenticatedError,
      );
      // Signed correctly all the same: it still isn't the kind we make.
      await expect(
        service.findCaller(aToken({ header: { alg: 'none' } })),
      ).rejects.toThrow(UnauthenticatedError);
    });

    it('refuses every algorithm but its own, even with the right key', async () => {
      const token = aToken({ header: { alg: 'HS512' }, hash: 'sha512' });

      await expect(service.findCaller(token)).rejects.toThrow(
        UnauthenticatedError,
      );
    });

    it('refuses a token signed with another key', async () => {
      const token = aToken({ secret: SECRET.replace('a', 'b') });

      await expect(service.findCaller(token)).rejects.toThrow(
        UnauthenticatedError,
      );
    });

    it('refuses a token that has run out', async () => {
      const token = aToken({ payload: { sub: DANA, exp: secondsFromNow(-1) } });

      await expect(service.findCaller(token)).rejects.toThrow(
        UnauthenticatedError,
      );
    });

    it("refuses a token that doesn't say when it ends, or whose it is", async () => {
      await expect(
        service.findCaller(aToken({ payload: { sub: DANA } })),
      ).rejects.toThrow(UnauthenticatedError);
      await expect(
        service.findCaller(aToken({ payload: { exp: secondsFromNow(60) } })),
      ).rejects.toThrow(UnauthenticatedError);
    });

    it.each([
      '',
      'made up',
      'one.two',
      'one.two.three',
      'one.two.three.four',
      `${encode(null)}.${encode(null)}.x`,
      'ș.ț.ă',
    ])('refuses text that is no token at all: "%s"', async (token) => {
      await expect(service.findCaller(token)).rejects.toThrow(
        UnauthenticatedError,
      );
    });
  });
});
