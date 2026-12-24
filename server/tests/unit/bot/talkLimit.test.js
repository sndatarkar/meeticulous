'use strict';
// One person's daily message limit for the free-talking Tithi (founder: 40 visitor, 100 signed in).
const limit = require('../../../lib/talkLimit');

beforeEach(() => limit._reset());
const takeMany = async (who, n) => { let last; for (let i = 0; i < n; i += 1) last = await limit.take(who); return last; };

test('a visitor gets 40 messages, the 41st is refused', async () => {
  expect(await takeMany({ visitorId: 'v1', ip: '1.1.1.1' }, 40)).toEqual({ allowed: true });
  expect(await limit.take({ visitorId: 'v1', ip: '1.1.1.1' })).toEqual({ allowed: false });
});
test('a signed-in person gets 100, whatever device they use', async () => {
  await takeMany({ userId: 'u1', visitorId: 'a', ip: '1.1.1.1' }, 60);
  expect(await takeMany({ userId: 'u1', visitorId: 'b', ip: '2.2.2.2' }, 40)).toEqual({ allowed: true });
  expect(await limit.take({ userId: 'u1', visitorId: 'c', ip: '3.3.3.3' })).toEqual({ allowed: false });
});
test('people behind one mobile network do not use up each other\'s limit', async () => {
  await takeMany({ visitorId: 'heavy', ip: '9.9.9.9' }, 45);
  expect(await limit.take({ visitorId: 'other', ip: '9.9.9.9' })).toEqual({ allowed: true });
});
test('making up new visitor ids stops at 400 for one address', async () => {
  let last;
  for (let i = 0; i < 400; i += 1) last = await limit.take({ visitorId: `fake-${i}`, ip: '6.6.6.6' });
  expect(last).toEqual({ allowed: true });
  expect(await limit.take({ visitorId: 'fake-401', ip: '6.6.6.6' })).toEqual({ allowed: false });
});
test('the limit is back the next day', async () => {
  const t0 = Date.now();
  const clock = jest.spyOn(Date, 'now').mockReturnValue(t0);
  await takeMany({ visitorId: 'v1' }, 41);
  clock.mockReturnValue(t0 + 24 * 60 * 60 * 1000 + 1);
  expect(await limit.take({ visitorId: 'v1' })).toEqual({ allowed: true });
});
