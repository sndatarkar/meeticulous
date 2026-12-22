// Click sounds for the four footer mascots (DoodleWordmark). Files are local
// (client/public/sounds/mascots); sources + licences are in
// MASCOT_INTERACTION_IMPLEMENTATION_REPORT.md.
//
// Web Audio, not <audio>: iOS Safari ignores `audio.volume`, so a GainNode is the
// only way to keep these quiet on iPhone.
const FILES = {
  m1: "/sounds/mascots/blue-pop.mp3",
  m2: "/sounds/mascots/cat-meow.mp3",
  m3: "/sounds/mascots/green-boing.mp3",
  m4: "/sounds/mascots/purple-twinkle.mp3",
};
export const VOLUME = 0.22;

const buffers = {};
let preloading = false;
let ctx = null;
let voice = null; // the one sound playing now: { src, gain }

// Fetch + decode ahead of the first click (~23 KB in all) so sound and motion start
// together. An OfflineAudioContext decodes without needing a user gesture and can
// never make a sound itself.
export function preloadMascotSounds() {
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (preloading || !Offline) return;
  preloading = true;
  const decoder = new Offline(1, 1, 44100);
  Object.entries(FILES).forEach(async ([key, url]) => {
    try {
      const res = await fetch(url);
      if (!res.ok) return;
      const data = await res.arrayBuffer();
      buffers[key] = await new Promise((ok, fail) => { decoder.decodeAudioData(data, ok, fail); });
    } catch { /* offline or undecodable: that mascot just stays silent */ }
  });
}

// Call from a click handler. Cuts off whatever is still playing, so repeated
// clicks restart the sound instead of stacking it.
export function playMascotSound(key) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC || !buffers[key]) return;
    ctx = ctx || new AC();
    // iOS also reports "interrupted" (after a call or app switch), not just "suspended"
    if (ctx.state !== "running") ctx.resume().catch(() => {});

    const now = ctx.currentTime;
    if (voice) {
      voice.gain.gain.setTargetAtTime(0, now, 0.004); // short fade: a hard stop clicks
      voice.src.stop(now + 0.02);
    }
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = buffers[key];
    gain.gain.value = VOLUME;
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    const mine = { src, gain };
    voice = mine;
    src.onended = () => { if (voice === mine) voice = null; };
  } catch { /* no audio on this device */ }
}
