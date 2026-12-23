import { afterEach, beforeEach, expect, test } from 'vitest';
import { backdropAt } from '../utils/navBackdrop';

const WIDTH = 1000;
const layer = (html, left, width) => {
  const el = Object.assign(document.createElement('div'), { innerHTML: html }).firstChild;
  el.getBoundingClientRect = () => ({ left, right: left + width, width });
  return el;
};
let stack;
beforeEach(() => {
  document.body.innerHTML = '<main id="content"></main>';
  document.documentElement.getBoundingClientRect = () => ({ width: WIDTH });
  Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: WIDTH });
  document.elementsFromPoint = () => stack;
});
afterEach(() => { delete document.elementsFromPoint; document.body.innerHTML = ''; });

test('reads the site footer, which sits outside <main>', () => {
  const footer = layer('<footer style="background-color: rgb(122, 10, 40)"></footer>', 0, WIDTH);
  document.body.append(footer);
  stack = [footer, document.body];
  expect(backdropAt(60)?.color).toBe('rgb(122, 10, 40)');
});

test('at a given x, an inset card counts; the full-width reading still skips it', () => {
  const page = layer('<div style="background-color: rgb(255, 255, 255)"></div>', 0, WIDTH);
  const card = layer('<div style="background-color: rgb(255, 228, 234)"></div>', 100, 800);
  const chip = layer('<div style="background-color: rgb(1, 2, 3)"></div>', 290, 20);
  page.append(card); card.append(chip);
  document.getElementById('content').append(page);
  stack = [chip, card, page];
  expect(backdropAt(60, 300).color).toBe('rgb(255, 228, 234)');
  expect(backdropAt(60).color).toBe('rgb(255, 255, 255)');
});

test('floating UI outside main and footer never tints the bar', () => {
  const cookie = layer('<div style="background-color: rgb(9, 9, 9)"></div>', 0, WIDTH);
  document.body.append(cookie);
  stack = [cookie, document.body];
  expect(backdropAt(60)).toBeNull();
});
