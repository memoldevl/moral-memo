// Game sound effects, synthesised with Web Audio (no files to load, nothing to license).
// MM.sfx(name) — name: pick | drop | tap | correct | wrong | finish. Mute persists in mm_sfx_off.
(() => {
  'use strict';
  const KEY = 'mm_sfx_off';
  let ctx;
  const audio = () => {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  };
  // One short enveloped tone: freq (Hz), start offset (s), length (s), wave, peak gain, glide target.
  function tone(c, f, at, len, type = 'sine', peak = 0.18, to = null) {
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + len + 0.02);
  }
  const SOUNDS = {
    pick: c => tone(c, 520, 0, 0.07, 'triangle', 0.12, 760),
    drop: c => { tone(c, 420, 0, 0.09, 'sine', 0.2, 260); tone(c, 900, 0.01, 0.05, 'triangle', 0.06); },
    tap: c => tone(c, 660, 0, 0.05, 'triangle', 0.1),
    correct: c => { tone(c, 660, 0, 0.12, 'triangle', 0.16); tone(c, 990, 0.1, 0.22, 'triangle', 0.16); },
    wrong: c => tone(c, 220, 0, 0.22, 'sine', 0.18, 150),
    finish: c => [523, 659, 784, 1047].forEach((f, i) => tone(c, f, i * 0.09, 0.25, 'triangle', 0.14)),
  };
  MM.sfxOff = () => localStorage.getItem(KEY) === '1';
  MM.sfx = name => {
    if (MM.sfxOff() || !SOUNDS[name]) return;
    try { const c = audio(); if (c) SOUNDS[name](c); } catch (_) { /* never break a game for a sound */ }
  };
  MM.toggleSfx = () => {
    localStorage.setItem(KEY, MM.sfxOff() ? '0' : '1');
    return !MM.sfxOff();
  };
})();
