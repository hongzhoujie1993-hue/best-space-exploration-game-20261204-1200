// Sound: one job — small synthesised effects through WebAudio.
// No audio files, nothing fetched. M toggles mute.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let thrustNodes = null;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    o.connect(g).connect(ac.destination);
    o.start();
    o.stop(ac.currentTime + dur);
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      if (muted) this.stopThrust();
      return muted;
    },
    get muted() { return muted; },
    play(name) {
      if (muted) return;
      if (name === 'mine') { tone(880, 0.12, 'sine', 0.09, 1320); tone(1320, 0.1, 'sine', 0.05); }
      else if (name === 'hit') { tone(140, 0.25, 'sawtooth', 0.12, 60); }
      else if (name === 'scan') { tone(520, 0.5, 'sine', 0.06, 1040); }
      else if (name === 'scanDone') { tone(660, 0.12, 'sine', 0.08); setTimeout(() => tone(990, 0.2, 'sine', 0.08), 110); }
      else if (name === 'click') { tone(700, 0.05, 'square', 0.04); }
      else if (name === 'laser') { tone(1200, 0.09, 'square', 0.04, 300); }
      else if (name === 'win') { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'sine', 0.08), i * 140)); }
      else if (name === 'lose') { [392, 330, 262].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'sine', 0.07), i * 180)); }
    },
    startThrust() {
      if (muted || thrustNodes) return;
      const ac = ensure();
      if (!ac) return;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = 'sawtooth';
      o.frequency.value = 55;
      g.gain.value = 0.0;
      g.gain.linearRampToValueAtTime(0.035, ac.currentTime + 0.1);
      const f = ac.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 220;
      o.connect(f).connect(g).connect(ac.destination);
      o.start();
      thrustNodes = { o, g };
    },
    stopThrust() {
      if (!thrustNodes || !ctx) return;
      const { o, g } = thrustNodes;
      thrustNodes = null;
      try {
        g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.08);
        o.stop(ctx.currentTime + 0.1);
      } catch { /* already stopped */ }
    },
  };
}
