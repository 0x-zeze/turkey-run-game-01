// WebAudio procedural synthesizer for Gobble Dash (no audio files).

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (muted || typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      if (!ctx) ctx = new AudioCtx();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    } catch {
      return null;
    }
  }

  function unlock() {
    ensureContext();
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  function isMuted() {
    return muted;
  }

  function tone(type, startFreq, endFreq, duration, gainPeak, delay = 0) {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.015, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function gobble() {
    const ac = ensureContext();
    if (!ac) return;
    const notes = [440, 560, 400, 590, 420];
    for (let i = 0; i < notes.length; i++) {
      tone('triangle', notes[i], notes[i] * 0.82, 0.055, 0.12, i * 0.048);
    }
  }

  function dash() {
    const ac = ensureContext();
    if (!ac) return;
    const now = ac.currentTime;
    const dur = 0.24;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(450, now);
    filter.frequency.exponentialRampToValueAtTime(1900, now + dur);
    filter.Q.value = 1.6;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(now);
    tone('triangle', 320, 620, 0.14, 0.09, 0);
  }

  function alarm() {
    tone('sawtooth', 440, 465, 0.11, 0.11, 0);
    tone('sawtooth', 622, 587, 0.18, 0.12, 0.1);
  }

  function caught() {
    tone('sine', 165, 48, 0.28, 0.22, 0);
    tone('square', 110, 52, 0.16, 0.09, 0.02);
  }

  function corn() {
    tone('sine', 660, 740, 0.07, 0.11, 0);
    tone('sine', 990, 1080, 0.09, 0.11, 0.055);
  }

  function stageClear() {
    const chord = [523.25, 659.25, 783.99];
    chord.forEach((f, i) => tone('triangle', f, f * 1.01, 0.18, 0.12, i * 0.07));
  }

  function win() {
    const fanfare = [523.25, 659.25, 783.99, 1046.5];
    fanfare.forEach((f, i) => {
      const dur = i === fanfare.length - 1 ? 0.42 : 0.14;
      tone('triangle', f, f, dur, 0.14, i * 0.11);
      tone('sine', f * 0.5, f * 0.5, dur, 0.07, i * 0.11);
    });
  }

  function playEvents(events) {
    for (const ev of events) {
      if (ev === 'gobble') gobble();
      else if (ev === 'dash') dash();
      else if (ev === 'alarm') alarm();
      else if (ev === 'caught') caught();
      else if (ev === 'corn') corn();
      else if (ev === 'stageClear') stageClear();
      else if (ev === 'win') win();
    }
  }

  return { unlock, toggleMute, isMuted, gobble, dash, alarm, caught, corn, stageClear, win, playEvents };
}
