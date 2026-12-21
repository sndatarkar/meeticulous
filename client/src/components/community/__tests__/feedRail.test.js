import { byAudience } from '../FeedRail';

const of = (role) => ({ author: { role } });

test('audience filter: dual members count as both, staff only under everyone', () => {
  const all = ['host', 'host_guest', 'guest', 'staff'].map(of);
  expect(all.filter(byAudience('everyone'))).toHaveLength(4);
  expect(all.filter(byAudience('hosts')).map((i) => i.author.role)).toEqual(['host', 'host_guest']);
  expect(all.filter(byAudience('guests')).map((i) => i.author.role)).toEqual(['host_guest', 'guest']);
});
