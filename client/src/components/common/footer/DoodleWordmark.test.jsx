import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { existsSync } from 'node:fs';

const NAMES = ['Blue axolotl', 'Sleepy orange cat', 'Green sprout', 'Purple star with a laptop'];
let started; let stopped; let gains; let fetched;

class FakeOffline {
  decodeAudioData(data, ok) { ok({ from: data }); }
}
class FakeCtx {
  constructor() { this.state = 'running'; this.currentTime = 0; this.destination = {}; }
  resume() { return Promise.resolve(); }
  createGain() {
    const g = { gain: { value: 1, setTargetAtTime: vi.fn() }, connect() {} };
    gains.push(g);
    return g;
  }
  createBufferSource() {
    const s = { connect() {}, start: () => started.push(s.buffer.from), stop: () => stopped.push(s.buffer.from) };
    return s;
  }
}

let DoodleWordmark; let VOLUME;
beforeEach(async () => {
  started = []; stopped = []; gains = []; fetched = [];
  vi.resetModules(); // the sound module keeps one context + one voice per page
  vi.stubGlobal('OfflineAudioContext', FakeOffline);
  vi.stubGlobal('AudioContext', FakeCtx);
  vi.stubGlobal('IntersectionObserver', undefined); // → in view straight away
  vi.stubGlobal('fetch', vi.fn(async (url) => {
    fetched.push(url);
    return { ok: true, arrayBuffer: async () => url };
  }));
  ({ default: DoodleWordmark } = await import('./DoodleWordmark'));
  ({ VOLUME } = await import('./mascotSound'));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const ready = async () => {
  render(<DoodleWordmark />);
  await waitFor(() => expect(fetched).toHaveLength(4));
  await new Promise((r) => { setTimeout(r, 0); });
};

describe('<DoodleWordmark> mascots', () => {
  test('four named buttons, none inside an aria-hidden parent', async () => {
    await ready();
    expect(screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(NAMES);
    screen.getAllByRole('button').forEach((b) => expect(b.closest('[aria-hidden="true"]')).toBeNull());
  });

  test('sounds are local files that exist in the repo', async () => {
    await ready();
    fetched.forEach((url) => {
      expect(url).toMatch(/^\/sounds\/mascots\//);
      expect(existsSync(`public${url}`)).toBe(true);
    });
  });

  test('silent on load, hover and focus; each click plays its own sound at 20–25%', async () => {
    await ready();
    const buttons = screen.getAllByRole('button');
    buttons.forEach((b) => { fireEvent.mouseOver(b); fireEvent.focus(b); });
    expect(started).toEqual([]);
    buttons.forEach((b) => fireEvent.click(b));
    expect(new Set(started).size).toBe(4);
    expect(VOLUME).toBeGreaterThanOrEqual(0.2);
    expect(VOLUME).toBeLessThanOrEqual(0.25);
    gains.forEach((g) => expect(g.gain.value).toBe(VOLUME));
  });

  test('a repeated click stops the first sound before starting the next', async () => {
    await ready();
    const cat = screen.getByRole('button', { name: NAMES[1] });
    fireEvent.click(cat);
    expect(stopped).toHaveLength(0);
    fireEvent.click(cat);
    expect(started).toHaveLength(2);
    expect(stopped).toHaveLength(1);
  });

  test('click arms the reaction and announces the line, even with no audio support', async () => {
    vi.stubGlobal('AudioContext', undefined);
    await ready();
    const cat = screen.getByRole('button', { name: NAMES[1] });
    fireEvent.click(cat);
    expect(cat.hasAttribute('data-react')).toBe(true);
    expect(screen.getByRole('status').textContent).toBe('Wake me for the next booking.');
    expect(started).toEqual([]);
  });
});
