import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { aNewUser } from '../src/users/users.builder.js';
import { createTestApp } from './app.js';

describe('access tokens', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  /** Registers somebody and signs them in. */
  async function signedIn(values?: Parameters<typeof aNewUser>[0]) {
    const { email, displayName, password } = aNewUser(values);
    await request(app.getHttpServer())
      .post('/users')
      .send({ email, displayName, password })
      .expect(202);
    const { body } = await request(app.getHttpServer())
      .post('/sessions')
      .send({ email, password })
      .expect(201);
    return { email, sessionToken: body.token as string };
  }

  function getAccessToken(token?: string): request.Test {
    const req = request(app.getHttpServer()).post(
      '/sessions/current/access-token',
    );
    return token === undefined
      ? req
      : req.set('Authorization', `Bearer ${token}`);
  }

  function me(token?: string): request.Test {
    const req = request(app.getHttpServer()).get('/users/me');
    return token === undefined
      ? req
      : req.set('Authorization', `Bearer ${token}`);
  }

  describe('POST /sessions/current/access-token', () => {
    it('answers 200 with a token and when it ends', async () => {
      const { sessionToken } = await signedIn();

      const res = await getAccessToken(sessionToken).expect(200);

      expect(res.body).toEqual({
        accessToken: expect.stringMatching(/^[\w-]+\.[\w-]+\.[\w-]+$/),
        expiresAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT[\d:.]+Z$/),
      });
    });

    it('answers 401 without the token of a session', async () => {
      await getAccessToken().expect(401);
      await getAccessToken('made up').expect(401);
    });

    // Otherwise whoever steals one could keep it alive for ever.
    it("doesn't give a new access token for an old one", async () => {
      const { sessionToken } = await signedIn();
      const { body } = await getAccessToken(sessionToken).expect(200);

      await getAccessToken(body.accessToken).expect(401);
    });
  });

  describe('GET /users/me', () => {
    it('answers who is calling, and nothing internal', async () => {
      const { email, sessionToken } = await signedIn({ displayName: 'Dana' });
      const { body } = await getAccessToken(sessionToken).expect(200);

      const res = await me(body.accessToken).expect(200);

      expect(res.body).toEqual({ email, displayName: 'Dana' });
    });

    it('answers 401 without a token, and for one that is no good', async () => {
      const { sessionToken } = await signedIn();

      for (const token of [undefined, 'made up', sessionToken]) {
        const res = await me(token).expect(401);

        expect(res.type).toBe('application/problem+json');
        expect(res.headers['www-authenticate']).toBe('Bearer');
      }
    });

    // The whole attack, over HTTP: Bob copies Dana's ID into his own token and
    // says that it needs no signature.
    it("doesn't let Bob be Dana", async () => {
      const ids = await Promise.all(
        ['Dana', 'Bob'].map(async (displayName) => {
          const { sessionToken } = await signedIn({ displayName });
          const { body } = await getAccessToken(sessionToken).expect(200);
          const payload = (body.accessToken as string).split('.')[1] ?? '';
          return Buffer.from(payload, 'base64url').toString();
        }),
      );
      const encode = (text: string) => Buffer.from(text).toString('base64url');
      const forged = `${encode('{"alg":"none"}')}.${encode(ids[0] ?? '')}.`;

      await me(forged).expect(401);
    });
  });
});
