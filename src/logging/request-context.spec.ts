import { EventEmitter } from 'node:events';
import { setTimeout } from 'node:timers/promises';
import {
  bindToRequestContext,
  currentRequestId,
  runWithRequestContext,
} from './request-context.js';

describe('request context', () => {
  it('has no request ID outside a request', () => {
    expect(currentRequestId()).toBeUndefined();
  });

  it('keeps the request ID across awaits inside the request', async () => {
    const seen = await runWithRequestContext(
      { requestId: 'req-1' },
      async () => {
        await setTimeout(1);
        return currentRequestId();
      },
    );

    expect(seen).toBe('req-1');
  });

  // Like a socket's 'close' when the client hangs up: the listener is added
  // inside the request, but something outside it emits the event.
  it('loses the ID in a listener called from outside, unless bound', () => {
    const socket = new EventEmitter();
    const seen: Record<string, string | undefined> = {};

    runWithRequestContext({ requestId: 'req-1' }, () => {
      socket.on('close', () => {
        seen.plain = currentRequestId();
      });
      socket.on(
        'close',
        bindToRequestContext(() => {
          seen.bound = currentRequestId();
        }),
      );
    });
    socket.emit('close');

    expect(seen).toEqual({ plain: undefined, bound: 'req-1' });
  });
});
