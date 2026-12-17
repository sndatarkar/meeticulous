/**
 * retryWhenBusy — ask the API again when it was too busy to answer.
 *
 * A 429 says "not now", not "no such page". Passed on to the page it rendered
 * "Course not found", and that is what got saved for crawlers (2026-12-17).
 * A real answer (200, 404, 500) is returned as it is, first time.
 *
 * Waits are capped: the page being rendered gives up after 30s. If the API is still
 * refusing after the last try, the caller decides; prerender.mjs doesn't save the page.
 */
const BUSY = new Set([429, 502, 503, 504]);
const PACE_MS = [1000, 3000]; // between tries, when the API doesn't say how long
const MAX_WAIT_MS = 10000;

const waitFor = (res, attempt) => {
  const asked = Number(res?.headers.get('retry-after') || res?.headers.get('ratelimit-reset'));
  return asked > 0 ? Math.min(asked * 1000, MAX_WAIT_MS) : PACE_MS[attempt];
};

export async function retryWhenBusy(call, { sleep = (ms) => new Promise((r) => { setTimeout(r, ms); }) } = {}) {
  for (let attempt = 0; ; attempt += 1) {
    const last = attempt === PACE_MS.length;
    let res = null;
    try {
      res = await call();
      if (last || !BUSY.has(res.status)) return res;
    } catch (err) {
      if (last) throw err;
    }
    await sleep(waitFor(res, attempt));
  }
}
