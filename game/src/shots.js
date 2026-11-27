// Deterministic staged shot runner for ?shot=start|play|chase|end&seed=N.

import { FIELD, FIXED_DT, PLAYER, WIDTH } from './config.js';
import { advanceStage, createWorld, startGame, stepWorld } from './world.js';
import { renderWorld } from './render.js';

const EMPTY_INPUT = {
  dx: 0,
  dy: 0,
  dash: false,
  pause: false,
  restart: false,
  start: false,
  mute: false,
  click: null,
};

function autopilotInput(world, mode) {
  if (world.state !== 'playing') return EMPTY_INPUT;

  const t = world.turkey;
  const stage = world.stage;
  let dx = 1;
  let dy = 0;
  let dash = false;

  const exitCenterY = stage.exit.y + stage.exit.h * 0.5;
  let desiredY = exitCenterY;

  // Gently veer toward upcoming corn along the path to charge Gobble Dash
  let bestCornDist = 155;
  for (let i = 0; i < stage.corns.length; i++) {
    const c = stage.corns[i];
    if (c.collected) continue;
    const cx = c.x - t.x;
    const cy = c.y - t.y;
    if (cx > -8 && cx < 140 && Math.abs(cy) < 105) {
      const d = Math.hypot(cx, cy);
      if (d < bestCornDist) {
        bestCornDist = d;
        desiredY = c.y;
      }
    }
  }

  // In chase shot once in Stage 3 (Kitchen), step into a farmer's cone to trigger red-cone chase
  if (mode === 'chase' && world.stageIndex === 2) {
    let targetFarmer = stage.farmers[0];
    let bestD = Infinity;
    for (let i = 0; i < stage.farmers.length; i++) {
      const cand = stage.farmers[i];
      const d = Math.hypot(cand.x - t.x, cand.y - t.y);
      if (cand.x >= t.x - 140 && d < bestD) {
        bestD = d;
        targetFarmer = cand;
      }
    }
    if (targetFarmer && targetFarmer.state !== 'chase' && t.x > 340) {
      const lureX = targetFarmer.x + Math.cos(targetFarmer.angle) * 95;
      const lureY = targetFarmer.y + Math.sin(targetFarmer.angle) * 95;
      desiredY = Math.max(FIELD.top + 40, Math.min(FIELD.bottom - 40, lureY));
      const dLureX = lureX - t.x;
      if (dLureX < -18) dx = -0.8;
      else if (Math.abs(dLureX) <= 18) dx = 0;
    }
  }

  // Wall lookahead avoidance so autopilot never snags on fences/counters
  for (let i = 0; i < stage.walls.length; i++) {
    const w = stage.walls[i];
    if (w.x + w.w >= t.x - 16 && w.x <= t.x + 92) {
      if (t.y >= w.y - 30 && t.y <= w.y + w.h + 30) {
        const aboveSpace = w.y - FIELD.top;
        const belowSpace = FIELD.bottom - (w.y + w.h);
        const goAbove = aboveSpace > 72 && (Math.abs(t.y - w.y) < Math.abs(t.y - (w.y + w.h)) || belowSpace <= 72);
        desiredY = goAbove ? Math.max(FIELD.top + 38, w.y - 42) : Math.min(FIELD.bottom - 38, w.y + w.h + 42);
        break;
      }
    }
  }

  // Hazard steering in Kitchen (ovens and falling/swinging knives)
  for (let i = 0; i < stage.ovens.length; i++) {
    const o = stage.ovens[i];
    if (o.state === 'idle') continue;
    if (o.x + o.w >= t.x - 12 && o.x <= t.x + 88 && t.y >= o.y - 26 && t.y <= o.y + o.h + 26) {
      if (t.dashMeter >= PLAYER.dashCost && t.dashTimer <= 0 && !(mode === 'chase' && world.stageIndex === 2 && world.alarmLevel !== 'chase')) {
        dash = true;
      } else {
        const midY = o.y + o.h * 0.5;
        desiredY = t.y < midY ? Math.max(FIELD.top + 36, o.y - 46) : Math.min(FIELD.bottom - 36, o.y + o.h + 46);
      }
    }
  }

  for (let i = 0; i < stage.knives.length; i++) {
    const k = stage.knives[i];
    const kx = k.kind === 'swing' ? k.tipX : k.x;
    const ky = k.kind === 'swing' ? k.tipY : k.y;
    let d = Math.hypot(kx - t.x, ky - t.y);
    let avoidY = ky;
    if (mode === 'play' && k.kind === 'swing') {
      const midY = (k.ay + k.tipY) * 0.5;
      const dMid = Math.hypot((k.ax + k.tipX) * 0.5 - t.x, midY - t.y);
      if (dMid < d) {
        d = dMid;
        avoidY = midY;
      }
    }
    if (d < 88 && (k.kind === 'swing' || k.state !== 'up')) {
      if (t.dashMeter >= PLAYER.dashCost && t.dashTimer <= 0 && d < 66 && !(mode === 'chase' && world.stageIndex === 2 && world.alarmLevel !== 'chase')) {
        dash = true;
      } else {
        desiredY = t.y < avoidY ? Math.max(FIELD.top + 36, avoidY - 68) : Math.min(FIELD.bottom - 36, avoidY + 68);
      }
    }
  }

  // Farmer proximity reaction: evade or dash away
  const keepDashForChase = mode === 'chase' && world.stageIndex === 2 && world.alarmLevel !== 'chase';
  for (let i = 0; i < stage.farmers.length; i++) {
    const f = stage.farmers[i];
    const d = Math.hypot(f.x - t.x, f.y - t.y);
    if (mode === 'chase' && world.stageIndex === 2) {
      if (f.state === 'chase' && d < 220 && t.dashMeter >= PLAYER.dashCost && t.dashTimer <= 0) {
        dash = true;
        dx = 1;
        desiredY = 360;
      } else if (d < 95 && f.state !== 'chase') {
        desiredY = t.y < f.y ? Math.max(FIELD.top + 42, f.y - 75) : Math.min(FIELD.bottom - 42, f.y + 75);
      }
    } else if (d < 155) {
      if (!keepDashForChase && d < 125 && t.dashMeter >= PLAYER.dashCost && t.dashTimer <= 0) {
        dash = true;
      } else {
        desiredY = t.y < f.y ? Math.max(FIELD.top + 42, f.y - 105) : Math.min(FIELD.bottom - 42, f.y + 105);
      }
    }
  }

  // Home directly into exit doorway when close to right edge of stage
  if (t.x >= stage.exit.x - 165) {
    dx = t.x < stage.exit.x + 12 ? 1 : 0;
    desiredY = exitCenterY;
    if (!keepDashForChase && t.dashMeter >= PLAYER.dashCost && t.dashTimer <= 0 && Math.abs(t.y - exitCenterY) < 45) {
      dash = true;
    }
  }

  const diffY = desiredY - t.y;
  if (Math.abs(diffY) > 6) dy = diffY > 0 ? 1 : -1;

  return {
    dx,
    dy,
    dash,
    pause: false,
    restart: false,
    start: false,
    mute: false,
    click: null,
  };
}

export const SHOT_STEPS = {
  start: 45,
  play: 308,
  chase: 1900,
  end: 2500,
};

export function buildShotWorld(shot, seed = 1) {
  const world = createWorld(seed);

  if (shot === 'start') {
    for (let i = 0; i < SHOT_STEPS.start; i++) {
      stepWorld(world, EMPTY_INPUT, FIXED_DT);
    }
    return world;
  }

  startGame(world);

  if (shot === 'play') {
    advanceStage(world);
    advanceStage(world);
    for (let i = 0; i < SHOT_STEPS.play; i++) {
      stepWorld(world, autopilotInput(world, 'play'), FIXED_DT);
    }
    // Keep banner faded so gameplay, farmer cone, ovens, knives, hay bales, and corn read clearly.
    world.stageBannerTimer = 0;
    return world;
  }

  if (shot === 'chase') {
    let lockedDashFrames = 0;
    for (let i = 0; i < SHOT_STEPS.chase; i++) {
      stepWorld(world, autopilotInput(world, 'chase'), FIXED_DT);
      if (world.state === 'caught') {
        startGame(world);
        continue;
      }
      if (world.stageIndex === 2 && world.alarmLevel === 'chase' && world.turkey.dashTimer > 0) {
        lockedDashFrames += 1;
        if (lockedDashFrames >= 17) break;
      }
    }
    world.stageBannerTimer = 0;
    return world;
  }

  if (shot === 'end') {
    for (let i = 0; i < SHOT_STEPS.end; i++) {
      const inp = world.state === 'playing' ? autopilotInput(world, 'end') : EMPTY_INPUT;
      stepWorld(world, inp, FIXED_DT);
      if (world.state === 'caught') {
        startGame(world);
      }
    }
    return world;
  }

  // Fallback for unknown shot names: return started world after a short fixed run.
  for (let i = 0; i < SHOT_STEPS.play; i++) {
    stepWorld(world, autopilotInput(world, 'play'), FIXED_DT);
  }
  return world;
}

export function renderStagedShot(ctx, shot, seed = 1) {
  const world = buildShotWorld(shot, seed);
  renderWorld(ctx, world);
  if (typeof window !== 'undefined') {
    window.__shotReady = true;
    window.__shotInfo = {
      shot,
      seed,
      state: world.state,
      stage: world.stage.cfg.id,
      alarm: world.alarmLevel,
      dashing: world.turkey.dashTimer > 0,
      camX: Math.round(world.camX),
      turkeyX: Math.round(world.turkey.x),
      turkeyY: Math.round(world.turkey.y),
      score: world.score,
      lives: world.lives,
      visibleWidth: WIDTH,
    };
  }
  return world;
}
