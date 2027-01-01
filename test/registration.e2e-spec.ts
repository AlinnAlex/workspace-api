import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { aNewUser } from '../src/users/users.builder.js';
import { createTestApp } from './app.js';

describe('registration', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  function register(body: object): request.Test {
    return request(app.getHttpServer()).post('/users').send(body);
  }

  it('answers 202 with nothing in it', async () => {
    const res = await register(aNewUser()).expect(202);

    expect(res.text).toBe('');
  });

  // Everything a client can see, except the time and the request's own ID.
  it('answers the same when the email has an account', async () => {
    const user = aNewUser();
    const visible = ({ status, text, headers }: request.Response) => {
      const { date: _date, 'x-request-id': _id, ...rest } = headers;
      return { status, text, headers: rest };
    };

    const first = await register(user);
    const again = await register(user);
    const upperCase = await register({
      ...user,
      email: user.email.toUpperCase(),
    });

    expect(first.status).toBe(202);
    expect(visible(again)).toEqual(visible(first));
    expect(visible(upperCase)).toEqual(visible(first));
  });

  it.each([
    ['email', 'invalid_format', { email: 'dana' }],
    ['displayName', 'blank', { displayName: '' }],
    ['password', 'too_short', { password: 'hunter2' }],
  ])('answers 400 for a wrong %s: %s', async (field, code, values) => {
    const res = await register({ ...aNewUser(), ...values }).expect(400);

    expect(res.body.errors).toEqual([
      { pointer: `#/${field}`, code, detail: expect.any(String) },
    ]);
  });

  it('never repeats a refused password', async () => {
    const res = await register(aNewUser({ password: 'hunter2' })).expect(400);

    expect(res.text).not.toContain('hunter2');
  });

  it('answers 400 naming every value that is missing', async () => {
    const res = await register({}).expect(400);

    const pointers = res.body.errors.map(
      (error: { pointer: string }) => error.pointer,
    );
    expect(pointers.sort()).toEqual(['#/displayName', '#/email', '#/password']);
  });
});
