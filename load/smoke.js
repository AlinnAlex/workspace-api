// A smoke test: a little traffic against the running API, to see that the whole
// arrangement works (proxy, copies, database). `npm run smoke` runs it with k6.
import { check, sleep } from 'k6';
import http from 'k6/http';

const API = 'http://proxy';
// Nobody waits a minute for a page. After 5 seconds, a request has failed.
const PARAMS = {
  headers: { 'Content-Type': 'application/json' },
  timeout: '5s',
};

export const options = {
  // One user, clicking around for 20 seconds.
  vus: 1,
  duration: '20s',
  // What makes the run fail: a single wrong answer is enough.
  thresholds: { checks: ['rate==1'] },
};

// Runs once, before the traffic. What it returns, every round gets.
export function setup() {
  const slug = `smoke-${Date.now()}`;
  const body = JSON.stringify({ name: 'Smoke test', slug });
  const res = http.post(`${API}/organizations`, body, PARAMS);
  if (res.status !== 201) {
    throw new Error(`could not create an organization: ${res.status}`);
  }
  return { url: `${API}/organizations/${slug}` };
}

// One round: rename the organization, then read it twice, so that both copies
// are asked.
export default function ({ url }) {
  const name = `Smoke test ${__ITER}`;

  const renamed = http.patch(url, JSON.stringify({ name }), PARAMS);
  check(renamed, { 'the rename answers 200': (res) => res.status === 200 });

  for (let i = 0; i < 2; i++) {
    const read = http.get(url, PARAMS);
    check(read, {
      'the read answers 200': (res) => res.status === 200,
      'the read shows the new name': (res) =>
        res.status === 200 && res.json('name') === name,
    });
  }

  sleep(0.1);
}
