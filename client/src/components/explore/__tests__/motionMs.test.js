import { it, expect } from 'vitest';
import motionMs from '../motionMs';

// The production build rewrites "360ms" as ".36s": read as a bare number, motion vanished there.
it.each([['360ms', 360], ['.36s', 360], ['0.22s', 220], ['0ms', 0], ['0s', 0], ['', 0]])('a duration token of "%s" is %d ms', (value, ms) => {
  const element = document.createElement('div');
  element.style.setProperty('--dur', value);
  document.body.append(element);
  expect(motionMs('--dur', element)).toBe(ms);
  element.remove();
});
