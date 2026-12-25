'use strict';
const { reply, match, linesFor, GREETINGS, CHAT } = require('../../services/bot/greetings');

const key = (m) => match(m)?.key ?? null;
const every = (g) => [...linesFor(g), ...(g.native ? linesFor({ ...g.native, kept: g.kept }) : [])];

test('every phrase leads to its own greeting', () => {
  GREETINGS.forEach((g) => g.say.forEach((p) => expect([p, key(p)]).toEqual([p, g.key])));
});

test.each([
  ['Hi', 'hi'], ['hiii', 'hi'], ['Hey Tithi', 'hi'], ['Good Morning🌞🌻', 'good_morning'], ['goooood morningggg', 'good_morning'],
  ['how was your dayyy?', 'how_en'], ["Hello what's up guys", 'how_en'], ['Jay Bhim', 'jai_bhim'], ['JAI BHIM ji 🙏', 'jai_bhim'],
  ['Hello, jai bhim', 'jai_bhim'], ['namaste kaise ho', 'how_hi'], ['Kem cho??', 'how_gu'], ['नमस्ते जी', 'hello_hi'], ['வணக்கம்', 'hello_ta'],
])('%s is a greeting', (m, k) => expect(key(m)).toBe(k));

test.each(['Hi, my payment failed', 'hello can you help', 'booking', 'ok', 'Good morning, refund me', 'are you a bot', 'hi 9876543210', '', '🙂', 'tithi',
  'Hey, are you always this serious?'])('%s is left to the AI', (m) => {
  expect(match(m)).toBeNull();
});

test('a greeting of faith or community gets a plain reply, with nothing clever', () => {
  const kept = GREETINGS.filter((g) => g.kept);
  expect(kept.map((g) => g.key)).toEqual(expect.arrayContaining(['jai_bhim', 'namo_buddhay', 'salaam', 'sat_sri_akal', 'jai_shri_ram', 'jai_jinendra', 'praise_the_lord']));
  kept.forEach((g) => every(g).forEach((l) => {
    expect(l).not.toMatch(/\p{Extended_Pictographic}/u);
    Object.values(CHAT).forEach((c) => expect(l).not.toContain(c));
  }));
  // The same word for every faith and community, so nobody is treated differently.
  const neutral = kept.filter((g) => g.neutral);
  expect(neutral.map((g) => g.key)).toEqual(expect.arrayContaining(['jai_bhim', 'namo_buddhay', 'salaam', 'adaab', 'sat_sri_akal', 'waheguru', 'jai_jinendra', 'jai_shri_ram', 'har_har_mahadev', 'praise_the_lord', 'jai_johar']));
  neutral.forEach((g) => {
    expect([g.key, g.back]).toEqual([g.key, ['Namaste!']]);
    if (g.native) expect(['नमस्ते!', 'नमस्कार!', 'નમસ્તે!', 'ਨਮਸਤੇ!', 'نمستے!', 'ନମସ୍କାର!']).toContain(g.native.back[0]);
  });
});

test('she answers in the script the person used', () => {
  expect(reply('जय भीम')).toMatch(/^नमस्ते! [\p{Script=Devanagari}]/u);
  expect(reply('kem cho')).toMatch(/^[\p{Script=Latin}\P{L}]+$/u);
  expect(reply('السلام علیکم')).toMatch(/^نمستے!/);
});

test('there are several ways to answer, and none is used twice in a chat', () => {
  ['hi', 'good morning', 'namaste', 'how are you', 'kaise ho'].forEach((m) => expect(linesFor(match(m), m).length).toBeGreaterThanOrEqual(15));
  GREETINGS.forEach((g) => expect(linesFor(g).length).toBeGreaterThanOrEqual(2));
  const [only, ...said] = linesFor(match('jai bhim'));
  const history = said.flatMap((content) => [{ role: 'assistant', content }, { role: 'assistant', content: 'A real answer.' }]);
  expect(reply('jai bhim', { history })).toBe(only);
  expect(reply('jai bhim', { history: [...history, { role: 'assistant', content: only }, { role: 'assistant', content: 'A real answer.' }] })).toBeNull();
});

test('after two saved lines in a row the AI takes over', () => {
  const [a, b] = linesFor(match('hi'));
  const line = (content) => ({ role: 'assistant', content });
  expect(reply('hello', { history: [line(a), line(b)] })).toBeNull();
  expect(reply('hello', { history: [line(a), line('A real answer.')] })).toEqual(expect.any(String));
});
