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

test('Jai Bhim and every other greeting of faith or community is returned as itself, with nothing clever', () => {
  const kept = GREETINGS.filter((g) => g.kept);
  expect(kept.map((g) => g.key)).toEqual(expect.arrayContaining(['jai_bhim', 'namo_buddhay', 'salaam', 'sat_sri_akal', 'jai_shri_ram', 'jai_jinendra', 'praise_the_lord']));
  kept.forEach((g) => every(g).forEach((l) => {
    expect(l).not.toMatch(/\p{Extended_Pictographic}/u);
    Object.values(CHAT).forEach((c) => expect(l).not.toContain(c));
  }));
  every(GREETINGS.find((g) => g.key === 'jai_bhim')).forEach((l) => expect(l).toMatch(/^(Jai Bhim!|जय भीम!) /));
});

test('she answers in the script the person used', () => {
  expect(reply('जय भीम')).toMatch(/^जय भीम! [\p{Script=Devanagari}]/u);
  expect(reply('kem cho')).toMatch(/^[\p{Script=Latin}\P{L}]+$/u);
  expect(reply('السلام علیکم')).toMatch(/^وعلیکم السلام!/);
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
