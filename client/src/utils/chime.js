// Support-chat message tone (audit M10): a soft two-note chime made with Web Audio,
// so there's no audio asset to ship. Browsers block audio until a user gesture —
// unlockAudio() runs on the first click/keypress in the chat; until then, or with no
// Web Audio at all, the chime silently doesn't play. The mute choice is per device.
const KEY = 'mt_support_muted';
let ctx = null;

export const isMuted = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
export const setMuted = (m) => { try { localStorage.setItem(KEY, m ? '1' : '0'); } catch { /* private mode */ } };

export function unlockAudio() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = ctx || new AC();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  } catch { /* no audio on this device */ }
}

// Returns whether a chime was started (false when muted or audio is unavailable).
export function playChime() {
  if (isMuted()) return false;
  try {
    unlockAudio();
    if (!ctx) return false;
    const t0 = ctx.currentTime;
    [660, 880].forEach((hz, i) => {
      const start = t0 + i * 0.12;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, start);
      gain.gain.setValueAtTime(0.06, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.13);
    });
    return true;
  } catch { return false; }
}
