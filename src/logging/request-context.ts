import { AsyncLocalStorage } from 'node:async_hooks';

/** What every log line should know about the request it was written for. */
export interface RequestContext {
  readonly requestId: string;
}

/**
 * Returns `fn` tied to the current request's context. For callbacks that
 * something outside the request may call, such as an event listener: an
 * event emitted by the network runs in the network's context, not the
 * request's, unless the listener was bound.
 */
export function bindToRequestContext<A extends unknown[], R>(
  fn: (...args: A) => R,
): (...args: A) => R {
  return AsyncLocalStorage.bind(fn);
}


// One storage for the whole process, shared by every request. What
// getStore() returns depends on which request's code is running: run() gives
// each request its own context, and Node carries it through every await,
// timer and callback that request starts.
const storage = new AsyncLocalStorage<RequestContext>();

/** Runs `fn`, and everything it starts, inside one request's context. */
export function runWithRequestContext<T>(
  context: RequestContext,
  fn: () => T,
): T {
  return storage.run(context, fn);
}

/** The ID of the request being handled, or undefined outside of one. */
export function currentRequestId(): string | undefined {
  return storage.getStore()?.requestId;
}
