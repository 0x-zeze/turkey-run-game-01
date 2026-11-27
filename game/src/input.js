// Keyboard and canvas pointer input state for Gobble Dash.

import { WIDTH, HEIGHT } from './config.js';

const PREVENT_KEYS = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
]);

export function createInput(canvas, onFirstGesture) {
  const held = new Set();
  const pending = {
    dash: false,
    pause: false,
    restart: false,
    start: false,
    mute: false,
    click: null,
  };

  let gestured = false;
  function noteGesture() {
    if (!gestured) {
      gestured = true;
      if (onFirstGesture) onFirstGesture();
    }
  }

  function onKeyDown(e) {
    noteGesture();
    if (PREVENT_KEYS.has(e.code)) e.preventDefault();
    const isRepeat = e.repeat;
    held.add(e.code);
    if (!isRepeat) {
      if (e.code === 'Space') pending.dash = true;
      else if (e.code === 'KeyP' || e.code === 'Escape') pending.pause = true;
      else if (e.code === 'KeyR') pending.restart = true;
      else if (e.code === 'Enter') pending.start = true;
      else if (e.code === 'KeyM') pending.mute = true;
    }
  }

  function onKeyUp(e) {
    held.delete(e.code);
  }

  function onBlur() {
    held.clear();
  }

  function onPointerDown(e) {
    noteGesture();
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    pending.click = {
      x: ((e.clientX - rect.left) / rect.width) * WIDTH,
      y: ((e.clientY - rect.top) / rect.height) * HEIGHT,
    };
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
  }
  if (canvas) {
    canvas.addEventListener('pointerdown', onPointerDown);
  }

  function sample() {
    const right = held.has('KeyD') || held.has('ArrowRight') ? 1 : 0;
    const left = held.has('KeyA') || held.has('ArrowLeft') ? 1 : 0;
    const down = held.has('KeyS') || held.has('ArrowDown') ? 1 : 0;
    const up = held.has('KeyW') || held.has('ArrowUp') ? 1 : 0;
    const out = {
      dx: right - left,
      dy: down - up,
      dash: pending.dash,
      pause: pending.pause,
      restart: pending.restart,
      start: pending.start,
      mute: pending.mute,
      click: pending.click,
    };
    pending.dash = false;
    pending.pause = false;
    pending.restart = false;
    pending.start = false;
    pending.mute = false;
    pending.click = null;
    return out;
  }

  function isPressed(code) {
    return held.has(code);
  }

  function destroy() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    }
    if (canvas) {
      canvas.removeEventListener('pointerdown', onPointerDown);
    }
  }

  return { sample, isPressed, destroy };
}
