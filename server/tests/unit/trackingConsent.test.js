/**
 * Server conversions follow the visitor's cookie choice (utils/trackServer), and no
 * outside tool ever receives an email address as a person id (utils/posthog).
 * trackServer is silent under NODE_ENV=test, so it is loaded here with fake keys and
 * a fake fetch.
 */
const ENV = { ...process.env };
let mod, posthog;

const req = (consent) => ({
  headers: { cookie: `_fbp=fb.1.1.2${consent ? `; mt_consent=${consent}` : ''}`, 'user-agent': 'UA' },
  query: {}, body: {}, ip: '203.0.113.5',
});
const sent = () => global.fetch.mock.calls.map(([u, o]) => ({
  to: u.includes('google-analytics') ? 'ga4' : 'meta', body: JSON.parse(o.body),
}));

beforeEach(() => {
  jest.resetModules();
  Object.assign(process.env, {
    NODE_ENV: 'production', GA4_MEASUREMENT_ID: 'G-FAKE', GA4_API_SECRET: 's',
    FB_PIXEL_ID: '1', FB_CAPI_ACCESS_TOKEN: 't', SUPER_ADMIN_JWT_SECRET: 'unit-test-secret',
  });
  delete process.env.POSTHOG_PROJECT_TOKEN;
  global.fetch = jest.fn(async () => ({ ok: true }));
  posthog = require('../../utils/posthog');
  mod = require('../../utils/trackServer');
});
afterEach(() => { process.env = { ...ENV }; });

const pay = (conversion) => mod.trackServer('user-1', 'booking_paid', {}, { value: 500, email: 'a@b.com', eventId: 'pay_1', ...conversion });

describe('consent gate', () => {
  test.each([
    ['no choice yet', undefined, []],
    ['reject', 'a0m0', []],
    ['analytics only', 'a1m0', ['ga4']],
    ['marketing only', 'a0m1', ['meta']],
    ['accept', 'a1m1', ['ga4', 'meta']],
    ['junk value', 'yes', []],
  ])('%s', (_n, value, tools) => {
    pay({ req: req(value) });
    expect(sent().map((s) => s.to)).toEqual(tools);
  });

  test('no browser request (webhook, reconciler, cron) sends nothing', () => {
    pay({});
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('consent carried in signed sign-in state works without a cookie', () => {
    pay({ req: req(), consent: 'a1m1' });
    expect(sent().map((s) => s.to)).toEqual(['ga4', 'meta']);
  });

  test('analytics without marketing tells Google not to use the hit for ads', () => {
    pay({ req: req('a1m0') });
    expect(sent()[0].body.consent).toEqual({ ad_user_data: 'DENIED', ad_personalization: 'DENIED' });
  });

  test('CRM lead needs marketing consent too', () => {
    mod.sendMetaCrmLead({ email: 'a@b.com' });
    mod.sendMetaCrmLead({ email: 'a@b.com', req: req('a1m0') });
    expect(global.fetch).not.toHaveBeenCalled();
    mod.sendMetaCrmLead({ email: 'a@b.com', req: req('a0m1') });
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });
});

describe('an event with no name for a tool skips that tool', () => {
  const names = () => sent().map((s) => [s.to, s.to === 'ga4' ? s.body.events[0].name : s.body.data[0].event_name]);

  test('a new host is one GA4 event, and both Meta events', () => {
    mod.trackServer('host-1', 'user_registered', {}, { req: req('a1m1') });
    mod.trackServer('host-1', 'lead_captured', {}, { req: req('a1m1') });
    expect(names()).toEqual([['ga4', 'sign_up'], ['meta', 'CompleteRegistration'], ['meta', 'Lead']]);
  });

  test('no Meta name: GA4 only', () => {
    mod.CONVERSIONS.ga4_only = { ga4: 'ga4_only', meta: null }; // fresh module per test
    mod.trackServer('host-1', 'ga4_only', {}, { req: req('a1m1') });
    expect(names()).toEqual([['ga4', 'ga4_only']]);
  });
});

describe('GA4 visit link', () => {
  const withGa = (ga, session, consent = 'a1m1') => {
    const r = req(consent);
    r.headers.cookie += `${ga ? `; _ga=${ga}` : ''}${session ? `; _ga_FAKE=${session}` : ''}`;
    return r;
  };
  const link = () => {
    const { body } = sent().find((s) => s.to === 'ga4');
    return [body.client_id, body.events[0].params.session_id];
  };
  const madeUp = () => mod._internal.ga4ClientId('user-1');

  test.each([
    ['GS1 cookie', 'GS1.1.1766700000.3.1.1766700100.0.0.0'],
    ['GS2 cookie', 'GS2.1.s1766700000$o3$g1$t1766700100$j60$l0$h0'],
    ['GS2 cookie, URL-encoded', 'GS2.1.s1766700000%24o3%24g1'],
  ])('%s gives the browser id and the session', (_n, session) => {
    pay({ req: withGa('GA1.1.123.456', session) });
    expect(link()).toEqual(['123.456', '1766700000']);
  });

  test.each(['junk', 'GA1.1.abc.456', 'GA1.1.123', 'GA1.1.123.456.789', 'GA1.1.123.456<x>'])('bad _ga %s keeps the made-up id, no session', (ga) => {
    pay({ req: withGa(ga, 'GS1.1.1766700000.3') });
    expect(link()).toEqual([madeUp(), undefined]);
  });

  test.each(['junk', 'GS1.1.12ab.3', 'GS2.1.o3$s1766700000', 'GS2.1.s17x$o3', 'GS3.1.1766700000.3'])('bad session %s is left out', (session) => {
    pay({ req: withGa('GA1.1.123.456', session) });
    expect(link()).toEqual(['123.456', undefined]);
    expect(sent()[0].body.events[0].params).not.toHaveProperty('session_id');
  });

  test("another property's session cookie is ignored", () => {
    const r = withGa('GA1.1.123.456');
    r.headers.cookie += '; _ga_OTHER=GS1.1.1766700000.3';
    pay({ req: r });
    expect(link()).toEqual(['123.456', undefined]);
  });

  test('a passed id wins, and takes the session only from its own browser', () => {
    pay({ req: withGa('GA1.1.123.456', 'GS1.1.1766700000.3'), gaClientId: '123.456' });
    expect(link()).toEqual(['123.456', '1766700000']);
    global.fetch.mockClear();
    pay({ req: withGa('GA1.1.123.456', 'GS1.1.1766700000.3'), gaClientId: '9.9' });
    expect(link()).toEqual(['9.9', undefined]);
  });

  test.each([['junk'], [{ a: 1 }]])('a passed id that is junk (%j) falls back to the cookie', (gaClientId) => {
    pay({ req: withGa('GA1.1.123.456', 'GS1.1.1766700000.3'), gaClientId });
    expect(link()).toEqual(['123.456', '1766700000']);
  });

  test('ids carried in signed sign-in state work without a cookie', () => {
    pay({ req: req(), consent: 'a1m0', gaClientId: '123.456', gaSessionId: '1766700000' });
    expect(link()).toEqual(['123.456', '1766700000']);
  });

  test('no Analytics consent: nothing to GA4, and Meta never gets the ids', () => {
    pay({ req: withGa('GA1.1.123.456', 'GS1.1.1766700000.3', 'a0m1'), gaClientId: '123.456', gaSessionId: '1766700000' });
    expect(sent().map((s) => s.to)).toEqual(['meta']);
    expect(JSON.stringify(sent())).not.toMatch(/123\.456|1766700000/);
  });
});

describe('Meta Graph version', () => {
  const metaUrl = () => {
    mod.sendMetaCrmLead({ email: 'a@b.com', req: req('a0m1') });
    return global.fetch.mock.calls[0][0];
  };
  test('uses the shared default', () => {
    delete process.env.FB_API_VERSION;
    jest.resetModules();
    mod = require('../../utils/trackServer');
    expect(metaUrl()).toContain('graph.facebook.com/v27.0/1/events');
  });
  test('FB_API_VERSION overrides it without a deploy', () => {
    process.env.FB_API_VERSION = 'v26.0';
    jest.resetModules();
    mod = require('../../utils/trackServer');
    expect(metaUrl()).toContain('graph.facebook.com/v26.0/1/events');
  });
});

describe('guest ids', () => {
  test('an account id is used as is', () => {
    expect(posthog.resolveGuestId({ guestId: 'u1', guestEmail: 'a@b.com' })).toBe('u1');
  });
  test('an email becomes a stable opaque id', () => {
    const id = posthog.resolveGuestId({ guestEmail: ' Guest@Example.com ' });
    expect(id).toMatch(/^g_[0-9a-f]{32}$/);
    expect(posthog.resolveGuestId({ guestEmail: 'guest@example.com' })).toBe(id);
    expect(posthog.resolveGuestId({ guestEmail: 'other@example.com' })).not.toBe(id);
  });
  test('nothing known → null', () => expect(posthog.resolveGuestId({})).toBeNull());
  test('no raw email in any outbound payload', () => {
    mod.trackServer(posthog.resolveGuestId({ guestEmail: 'guest@example.com' }), 'booking_paid', {},
      { value: 1, email: 'guest@example.com', name: 'Asha', phone: '9876543210', req: req('a1m1') });
    expect(global.fetch).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(sent())).not.toMatch(/guest@example|Asha|9876543210/i);
  });
});
