import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { aNewUser } from '../src/users/users.builder.js';
import { createTestApp } from './app.js';

describe('signing in', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  async function registered(values?: Parameters<typeof aNewUser>[0]) {
    const user = aNewUser(values);
    await request(app.getHttpServer()).post('/users').send(user).expect(202);
    return user;
  }

  function signIn(body: object): request.Test {
    return request(app.getHttpServer()).post('/sessions').send(body);
  }

  function currentSession(authorization?: string): request.Test {
    const req = request(app.getHttpServer()).get('/sessions/current');
    return authorization === undefined
      ? req
      : req.set('Authorization', authorization);
  }

  describe('POST /sessions', () => {
    it('answers 201 with a token, when it ends, and where the session is', async () => {
      const { email, password } = await registered();

      const res = await signIn({ email, password }).expect(201);

      expect(res.body).toEqual({
        token: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
        expiresAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT[\d:.]+Z$/),
      });
      expect(res.headers.location).toBe('/sessions/current');
    });

    it('takes the email in any spelling, as registering does', async () => {
      const { email, password } = await registered();

      await signIn({ email: ` ${email.toUpperCase()} `, password }).expect(201);
    });

    // Everything a client can see, except the time and the request's own ID.
    it('answers the same for a wrong password and for an unknown email', async () => {
      const { email } = await registered();
      const password = 'not the password';
      const visible = ({ status, body, headers }: request.Response) => {
        const { date: _date, 'x-request-id': _id, etag: _etag, ...rest } =
          headers;
        return { status, body: { ...body, requestId: '' }, headers: rest };
      };

      const wrongPassword = await signIn({ email, password });
      const unknownEmail = await signIn({
        email: aNewUser().email,
        password,
      });

      expect(wrongPassword.status).toBe(401);
      expect(wrongPassword.body.detail).toBe('the email or password is wrong');
      expect(visible(unknownEmail)).toEqual(visible(wrongPassword));
    });

    // The rule about length is for choosing a password. Here it would only
    // tell a visitor something about the passwords we keep.
    it('answers 401, not 400, for a password too short to be anybody\'s', async () => {
      const { email } = await registered();

      await signIn({ email, password: 'short' }).expect(401);
    });

    it('answers 400 naming every value that is missing', async () => {
      const res = await signIn({}).expect(400);

      const pointers = res.body.errors.map(
        (error: { pointer: string }) => error.pointer,
      );
      expect(pointers.sort()).toEqual(['#/email', '#/password']);
    });
  });

  describe('GET /sessions/current', () => {
    it('answers who is signed in, and nothing internal', async () => {
      const { email, password } = await registered({ displayName: 'Dana' });
      const { body } = await signIn({ email, password });

      const res = await currentSession(`Bearer ${body.token}`).expect(200);

      expect(res.body).toEqual({
        user: { email, displayName: 'Dana' },
        expiresAt: body.expiresAt,
      });
    });

    it('takes "bearer" in any case, as HTTP says', async () => {
      const { email, password } = await registered();
      const { body } = await signIn({ email, password });

      await currentSession(`bearer ${body.token}`).expect(200);
    });

    it.each([
      ['no header', undefined],
      ['another scheme', 'Basic ZGFuYTpzZWNyZXQ='],
      ['no token', 'Bearer '],
      ['a token nobody was given', `Bearer ${'x'.repeat(43)}`],
    ])('answers 401 for %s', async (_case, authorization) => {
      const res = await currentSession(authorization).expect(401);

      expect(res.type).toBe('application/problem+json');
      expect(res.body).toMatchObject({ status: 401, title: 'Unauthorized' });
      // HTTP asks for it: how to sign the request.
      expect(res.headers['www-authenticate']).toBe('Bearer');
    });

    it("doesn't believe a caller who only says who they are", async () => {
      const { email } = await registered();

      await request(app.getHttpServer())
        .get('/sessions/current')
        .set('X-User', email)
        .query({ email })
        .expect(401);
    });
  });
});
