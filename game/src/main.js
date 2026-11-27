// Game boot, URL param handling (?shot, ?seed), and fixed-timestep loop.

import { FIXED_DT } from './config.js';
import { createWorld, stepWorld } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { renderWorld } from './render.js';
import { renderStagedShot } from './shots.js';

function boot() {
  const canvas = document.getElementById('game');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seedRaw = params.get('seed');
  const seed = seedRaw !== null && Number.isFinite(Number(seedRaw)) ? Number(seedRaw) : 1;

  if (shot) {
    renderStagedShot(ctx, shot, seed);
    return;
  }

  const audio = createAudio();
  const input = createInput(canvas, () => audio.unlock());
  const world = createWorld(seed);

  let lastTime = performance.now();
  let acc = 0;
  let paintedOnce = false;

  function frame(now) {
    const elapsed = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    acc += elapsed;

    while (acc >= FIXED_DT) {
      const sample = input.sample();
      if (sample.mute) audio.toggleMute();
      const events = stepWorld(world, sample, FIXED_DT);
      if (events.length > 0) audio.playEvents(events);
      acc -= FIXED_DT;
    }

    renderWorld(ctx, world);
    if (!paintedOnce) {
      paintedOnce = true;
      window.__shotReady = true;
    }
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

boot();
