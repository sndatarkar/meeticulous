import { describe, it, expect, vi, beforeEach } from 'vitest';
import { isMuted, setMuted, playChime } from '../utils/chime';

// Web Audio stub: counts oscillators started, so we can see a chime "play".
let started;
class FakeCtx {
  constructor() { this.state = 'running'; this.currentTime = 0; this.destination = {}; }
  resume() { return Promise.resolve(); }
  createOscillator() { return { type: '', frequency: { setValueAtTime: vi.fn() }, connect: vi.fn(), start: () => { started += 1; }, stop: vi.fn() }; }
  createGain() { return { gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: vi.fn() }; }
}

beforeEach(() => { started = 0; localStorage.clear(); window.AudioContext = FakeCtx; });

describe('chime', () => {
  it('mute persists in localStorage', () => {
    expect(isMuted()).toBe(false);
    setMuted(true);
    expect(localStorage.getItem('mt_support_muted')).toBe('1');
    expect(isMuted()).toBe(true);
    setMuted(false);
    expect(isMuted()).toBe(false);
  });

  it('plays two notes when not muted', () => {
    expect(playChime()).toBe(true);
    expect(started).toBe(2);
  });

  it('muted → no sound', () => {
    setMuted(true);
    expect(playChime()).toBe(false);
    expect(started).toBe(0);
  });

  it('no Web Audio → silently does nothing', () => {
    window.AudioContext = undefined;
    expect(() => playChime()).not.toThrow();
  });
});
