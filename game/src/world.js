// Deterministic game state machine, entity simulation, AI, and stage builder.

import {
  WIDTH,
  FIELD,
  PLAYER,
  FARMER,
  PALETTE,
  STAGES,
  UI_BUTTONS,
  PIXELS_PER_METER,
} from './config.js';
import { createRng, randRange, clamp, wrapAngle, lerpAngle } from './random.js';

export function pointInRect(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

// Slab intersection for ray/segment (x1,y1)->(x2,y2) against AABB. Returns t in [0,1] or null.
export function segmentRectHitT(x1, y1, x2, y2, r) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  let tMin = 0;
  let tMax = 1;

  if (Math.abs(dx) < 1e-8) {
    if (x1 < r.x || x1 > r.x + r.w) return null;
  } else {
    let tx1 = (r.x - x1) / dx;
    let tx2 = (r.x + r.w - x1) / dx;
    if (tx1 > tx2) [tx1, tx2] = [tx2, tx1];
    tMin = Math.max(tMin, tx1);
    tMax = Math.min(tMax, tx2);
    if (tMin > tMax) return null;
  }

  if (Math.abs(dy) < 1e-8) {
    if (y1 < r.y || y1 > r.y + r.h) return null;
  } else {
    let ty1 = (r.y - y1) / dy;
    let ty2 = (r.y + r.h - y1) / dy;
    if (ty1 > ty2) [ty1, ty2] = [ty2, ty1];
    tMin = Math.max(tMin, ty1);
    tMax = Math.min(tMax, ty2);
    if (tMin > tMax) return null;
  }

  return tMin >= 0 && tMin <= 1 ? tMin : null;
}

export function hasLineOfSight(x1, y1, x2, y2, walls) {
  for (let i = 0; i < walls.length; i++) {
    if (segmentRectHitT(x1, y1, x2, y2, walls[i]) !== null) return false;
  }
  return true;
}

export function castVisionRay(x, y, angle, maxRange, walls) {
  const ex = x + Math.cos(angle) * maxRange;
  const ey = y + Math.sin(angle) * maxRange;
  let bestT = 1;
  for (let i = 0; i < walls.length; i++) {
    const t = segmentRectHitT(x, y, ex, ey, walls[i]);
    if (t !== null && t < bestT) bestT = t;
  }
  return {
    x: x + Math.cos(angle) * maxRange * bestT,
    y: y + Math.sin(angle) * maxRange * bestT,
    dist: maxRange * bestT,
  };
}

function distPointToSegment(px, py, x1, y1, x2, y2) {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const len2 = vx * vx + vy * vy;
  if (len2 < 1e-6) return Math.hypot(px - x1, py - y1);
  const t = clamp(((px - x1) * vx + (py - y1) * vy) / len2, 0, 1);
  return Math.hypot(px - (x1 + vx * t), py - (y1 + vy * t));
}

function resolveCircleRect(entity, r) {
  const cx = clamp(entity.x, r.x, r.x + r.w);
  const cy = clamp(entity.y, r.y, r.y + r.h);
  const dx = entity.x - cx;
  const dy = entity.y - cy;
  const d2 = dx * dx + dy * dy;
  const rad = entity.radius;
  if (d2 >= rad * rad) return false;
  if (d2 > 1e-6) {
    const d = Math.sqrt(d2);
    const push = rad - d;
    entity.x += (dx / d) * push;
    entity.y += (dy / d) * push;
    return true;
  }
  const dLeft = Math.abs(entity.x - r.x);
  const dRight = Math.abs(r.x + r.w - entity.x);
  const dTop = Math.abs(entity.y - r.y);
  const dBottom = Math.abs(r.y + r.h - entity.y);
  const m = Math.min(dLeft, dRight, dTop, dBottom);
  if (m === dLeft) entity.x = r.x - rad;
  else if (m === dRight) entity.x = r.x + r.w + rad;
  else if (m === dTop) entity.y = r.y - rad;
  else entity.y = r.y + r.h + rad;
  return true;
}

function makeFarmer(x, y, waypoints, cfg, style) {
  const first = waypoints[1] || waypoints[0];
  const angle = Math.atan2(first.y - y, first.x - x);
  return {
    x,
    y,
    radius: FARMER.radius,
    angle,
    state: 'patrol',
    alertness: 0,
    waypoints,
    wpIndex: 1 % waypoints.length,
    lastSeenX: x,
    lastSeenY: y,
    loseSightTimer: 0,
    searchTimer: 0,
    searchBaseAngle: angle,
    stunTimer: 0,
    walkPhase: 0,
    patrolSpeed: cfg.patrolSpeed,
    chaseSpeed: cfg.chaseSpeed,
    coneRange: cfg.coneRange,
    coneHalfAngle: cfg.coneHalfAngle,
    style,
  };
}

function buildStageLayout(stageIndex, rng) {
  const cfg = STAGES[stageIndex];
  const walls = [];
  const hayBales = [];
  const corns = [];
  const farmers = [];
  const ovens = [];
  const knives = [];
  const props = [];

  const j = (amt) => randRange(rng, -amt, amt);

  if (stageIndex === 0) {
    // Stage 1: Farmyard - wooden rail fences, hay cover, golden corn trails, 2 farmers
    walls.push(
      { x: 310, y: 120, w: 26, h: 170, kind: 'fence' },
      { x: 310, y: 455, w: 26, h: 185, kind: 'fence' },
      { x: 640, y: 245, w: 190, h: 24, kind: 'fence' },
      { x: 970, y: 105, w: 26, h: 215, kind: 'fence' },
      { x: 970, y: 485, w: 26, h: 160, kind: 'fence' },
      { x: 1320, y: 390, w: 210, h: 24, kind: 'fence' },
      { x: 1675, y: 120, w: 26, h: 205, kind: 'fence' },
      { x: 1675, y: 465, w: 26, h: 175, kind: 'fence' },
    );

    hayBales.push(
      { x: 215, y: 525, w: 72, h: 52 },
      { x: 475, y: 150 + j(12), w: 76, h: 54 },
      { x: 760, y: 505 + j(12), w: 76, h: 54 },
      { x: 1120, y: 185 + j(12), w: 76, h: 54 },
      { x: 1475, y: 225 + j(12), w: 76, h: 54 },
      { x: 1835, y: 515 + j(12), w: 76, h: 54 },
    );

    const cornCoords = [
      [195, 365], [275, 365], [430, 325], [520, 440],
      [690, 175], [820, 355], [910, 400], [1085, 375],
      [1215, 520], [1395, 290], [1565, 490], [1765, 365],
      [1925, 260], [2020, 385],
    ];
    for (const [cx, cy] of cornCoords) {
      corns.push({ x: cx + j(10), y: cy + j(10), collected: false, bob: randRange(rng, 0, Math.PI * 2) });
    }

    farmers.push(
      makeFarmer(755, 365, [
        { x: 560, y: 365 },
        { x: 875, y: 365 },
        { x: 875, y: 565 },
        { x: 560, y: 565 },
      ], cfg, 'farmer'),
      makeFarmer(1510, 295, [
        { x: 1200, y: 280 },
        { x: 1580, y: 280 },
        { x: 1580, y: 545 },
        { x: 1200, y: 545 },
      ], cfg, 'farmer'),
    );

    for (let i = 0; i < 42; i++) {
      props.push({
        kind: i % 6 === 0 ? 'pumpkin' : 'leaf',
        x: randRange(rng, 60, cfg.width - 120),
        y: randRange(rng, FIELD.top + 14, FIELD.bottom - 14),
        size: randRange(rng, 7, 15),
        angle: randRange(rng, 0, Math.PI * 2),
        color: PALETTE.feathers[Math.floor(rng() * PALETTE.feathers.length)],
      });
    }
  } else if (stageIndex === 1) {
    // Stage 2: Barn - timber stalls, narrow sightlines, abundant hay bales, 3 farmers
    walls.push(
      { x: 290, y: 95, w: 30, h: 215, kind: 'timber' },
      { x: 290, y: 455, w: 30, h: 210, kind: 'timber' },
      { x: 590, y: 260, w: 210, h: 28, kind: 'timber' },
      { x: 890, y: 100, w: 30, h: 245, kind: 'timber' },
      { x: 890, y: 495, w: 30, h: 170, kind: 'timber' },
      { x: 1190, y: 405, w: 220, h: 28, kind: 'timber' },
      { x: 1495, y: 100, w: 30, h: 225, kind: 'timber' },
      { x: 1495, y: 470, w: 30, h: 195, kind: 'timber' },
      { x: 1795, y: 255, w: 195, h: 28, kind: 'timber' },
      { x: 2045, y: 450, w: 30, h: 210, kind: 'timber' },
    );

    hayBales.push(
      { x: 185, y: 165, w: 78, h: 56 },
      { x: 430, y: 525 + j(10), w: 78, h: 56 },
      { x: 720, y: 145 + j(10), w: 78, h: 56 },
      { x: 1020, y: 530 + j(10), w: 78, h: 56 },
      { x: 1325, y: 210 + j(10), w: 78, h: 56 },
      { x: 1630, y: 520 + j(10), w: 78, h: 56 },
      { x: 1935, y: 145 + j(10), w: 78, h: 56 },
    );

    const cornCoords = [
      [185, 385], [380, 380], [515, 200], [685, 420],
      [810, 385], [990, 290], [1120, 350], [1295, 520],
      [1425, 345], [1605, 285], [1730, 415], [1900, 380],
      [2050, 275], [2180, 385],
    ];
    for (const [cx, cy] of cornCoords) {
      corns.push({ x: cx + j(8), y: cy + j(8), collected: false, bob: randRange(rng, 0, Math.PI * 2) });
    }

    farmers.push(
      makeFarmer(640, 465, [
        { x: 420, y: 410 },
        { x: 805, y: 410 },
        { x: 805, y: 575 },
        { x: 420, y: 575 },
      ], cfg, 'farmer'),
      makeFarmer(1240, 265, [
        { x: 1030, y: 245 },
        { x: 1410, y: 245 },
        { x: 1410, y: 350 },
        { x: 1030, y: 350 },
      ], cfg, 'farmer'),
      makeFarmer(1840, 470, [
        { x: 1640, y: 405 },
        { x: 1980, y: 405 },
        { x: 1980, y: 560 },
        { x: 1640, y: 560 },
      ], cfg, 'farmer'),
    );

    for (let i = 0; i < 24; i++) {
      props.push({
        kind: i % 4 === 0 ? 'lantern' : 'straw',
        x: randRange(rng, 90, cfg.width - 130),
        y: randRange(rng, FIELD.top + 18, FIELD.bottom - 18),
        size: randRange(rng, 10, 18),
        angle: randRange(rng, 0, Math.PI * 2),
        color: PALETTE.hayLight,
      });
    }
  } else {
    // Stage 3: Kitchen - counters, blazing oven tiles, swinging & falling carving knives, chef farmers
    walls.push(
      { x: 310, y: 110, w: 34, h: 175, kind: 'counter' },
      { x: 310, y: 485, w: 34, h: 170, kind: 'counter' },
      { x: 640, y: 270, w: 190, h: 34, kind: 'counter' },
      { x: 1010, y: 110, w: 34, h: 195, kind: 'counter' },
      { x: 1010, y: 495, w: 34, h: 165, kind: 'counter' },
      { x: 1365, y: 425, w: 200, h: 34, kind: 'counter' },
      { x: 1740, y: 110, w: 34, h: 185, kind: 'counter' },
      { x: 1740, y: 490, w: 34, h: 170, kind: 'counter' },
      { x: 2085, y: 255, w: 140, h: 34, kind: 'counter' },
    );

    hayBales.push(
      { x: 200, y: 530, w: 72, h: 52 },
      { x: 525, y: 150, w: 72, h: 52 },
      { x: 895, y: 540, w: 72, h: 52 },
      { x: 1245, y: 165, w: 72, h: 52 },
      { x: 1620, y: 540, w: 72, h: 52 },
      { x: 1955, y: 155, w: 72, h: 52 },
    );

    const cornCoords = [
      [200, 385], [395, 365], [530, 425], [735, 195],
      [885, 365], [1110, 385], [1240, 495], [1460, 295],
      [1625, 380], [1845, 375], [1995, 455], [2160, 395],
      [2280, 375],
    ];
    for (const [cx, cy] of cornCoords) {
      corns.push({ x: cx + j(8), y: cy + j(8), collected: false, bob: randRange(rng, 0, Math.PI * 2) });
    }

    // Blazing oven hazard tiles (period 4.2s: 1.6s idle, 1.0s warn, 1.6s active)
    const ovenSpecs = [
      { x: 430, y: 255, w: 82, h: 82, phase: 0.4 },
      { x: 755, y: 445, w: 82, h: 82, phase: 2.1 },
      { x: 1120, y: 250, w: 82, h: 82, phase: 1.1 },
      { x: 1475, y: 515, w: 82, h: 82, phase: 2.9 },
      { x: 1850, y: 255, w: 82, h: 82, phase: 0.7 },
      { x: 2145, y: 455, w: 82, h: 82, phase: 1.8 },
    ];
    for (const o of ovenSpecs) {
      ovens.push({ ...o, period: 4.2, state: 'idle', heat: 0 });
    }

    // Swinging carving knives anchored to counters
    knives.push(
      {
        kind: 'swing',
        ax: 735, ay: 304,
        length: 118,
        baseAngle: Math.PI * 0.5,
        arcAmp: 0.95,
        speed: 2.35,
        phase: 0.3,
        angle: Math.PI * 0.5,
        tipX: 735, tipY: 422,
      },
      {
        kind: 'swing',
        ax: 1465, ay: 425,
        length: 120,
        baseAngle: -Math.PI * 0.5,
        arcAmp: 0.95,
        speed: 2.55,
        phase: 1.6,
        angle: -Math.PI * 0.5,
        tipX: 1465, tipY: 305,
      },
      {
        kind: 'swing',
        ax: 2155, ay: 289,
        length: 116,
        baseAngle: Math.PI * 0.5,
        arcAmp: 0.9,
        speed: 2.7,
        phase: 0.9,
        angle: Math.PI * 0.5,
        tipX: 2155, tipY: 405,
      },
    );

    // Falling carving knives with floor telegraph shadow
    const fallSpecs = [
      { x: 560, y: 375, phase: 0.2 },
      { x: 935, y: 335, phase: 1.5 },
      { x: 1285, y: 350, phase: 2.6 },
      { x: 1655, y: 315, phase: 0.8 },
      { x: 2010, y: 370, phase: 1.9 },
    ];
    for (const fk of fallSpecs) {
      knives.push({
        kind: 'fall',
        x: fk.x,
        y: fk.y,
        radius: 26,
        period: 3.4,
        phase: fk.phase,
        state: 'up',
        height: 1,
        progress: 0,
      });
    }

    farmers.push(
      makeFarmer(620, 500, [
        { x: 430, y: 495 },
        { x: 890, y: 495 },
        { x: 890, y: 585 },
        { x: 430, y: 585 },
      ], cfg, 'chef'),
      makeFarmer(1290, 260, [
        { x: 1105, y: 245 },
        { x: 1585, y: 245 },
        { x: 1585, y: 355 },
        { x: 1105, y: 355 },
      ], cfg, 'chef'),
      makeFarmer(1940, 480, [
        { x: 1825, y: 410 },
        { x: 2100, y: 410 },
        { x: 2100, y: 565 },
        { x: 1825, y: 565 },
      ], cfg, 'chef'),
    );

    for (let i = 0; i < 16; i++) {
      props.push({
        kind: 'pot',
        x: walls[i % walls.length].x + walls[i % walls.length].w * 0.5,
        y: walls[i % walls.length].y + randRange(rng, 18, Math.max(22, walls[i % walls.length].h - 18)),
        size: randRange(rng, 9, 13),
        angle: randRange(rng, 0, Math.PI * 2),
        color: '#b86832',
      });
    }
  }

  const exit = {
    x: cfg.width - 78,
    y: 300,
    w: 58,
    h: 170,
  };

  return { cfg, walls, hayBales, corns, farmers, ovens, knives, props, exit };
}

export function createWorld(seed = 1) {
  const numericSeed = Math.max(1, Math.floor(Number(seed)) || 1);
  const rng = createRng(numericSeed);
  const stage = buildStageLayout(0, rng);

  const world = {
    seed: numericSeed,
    rng,
    state: 'title',
    stageIndex: 0,
    stage,
    time: 0,
    titleTime: 0,
    score: 0,
    distanceMeters: 0,
    baseDistancePx: 0,
    maxStageX: 88,
    lives: PLAYER.maxLives,
    alarmLevel: 'safe',
    stageBannerTimer: 0,
    stageBannerText: '',
    shakeTimer: 0,
    shakePower: 0,
    camX: 0,
    turkey: {
      x: 88,
      y: 385,
      vx: 0,
      vy: 0,
      radius: PLAYER.radius,
      angle: 0,
      walkPhase: 0,
      dashMeter: PLAYER.dashStart,
      dashTimer: 0,
      dashDirX: 1,
      dashDirY: 0,
      invulnTimer: 0,
      hidden: false,
      trail: [],
    },
    particles: [],
    popups: [],
    ambientLeaves: [],
    events: [],
  };

  for (let i = 0; i < 24; i++) {
    world.ambientLeaves.push({
      x: randRange(rng, 0, WIDTH),
      y: randRange(rng, 0, 720),
      vx: randRange(rng, -24, -8),
      vy: randRange(rng, 14, 34),
      rot: randRange(rng, 0, Math.PI * 2),
      vrot: randRange(rng, -2, 2),
      size: randRange(rng, 6, 13),
      color: PALETTE.feathers[Math.floor(rng() * PALETTE.feathers.length)],
    });
  }

  return world;
}

export function startGame(world) {
  const rng = createRng(world.seed);
  world.rng = rng;
  world.state = 'playing';
  world.stageIndex = 0;
  world.stage = buildStageLayout(0, rng);
  world.time = 0;
  world.score = 0;
  world.distanceMeters = 0;
  world.baseDistancePx = 0;
  world.maxStageX = 88;
  world.lives = PLAYER.maxLives;
  world.alarmLevel = 'safe';
  world.stageBannerTimer = 2.0;
  world.stageBannerText = world.stage.cfg.name;
  world.shakeTimer = 0;
  world.shakePower = 0;
  world.camX = 0;
  world.particles = [];
  world.popups = [];
  world.events = ['gobble'];
  world.turkey = {
    x: 88,
    y: 385,
    vx: 0,
    vy: 0,
    radius: PLAYER.radius,
    angle: 0,
    walkPhase: 0,
    dashMeter: PLAYER.dashStart,
    dashTimer: 0,
    dashDirX: 1,
    dashDirY: 0,
    invulnTimer: 0,
    hidden: false,
    trail: [],
  };
}

export function advanceStage(world) {
  const prevWidth = world.stage.cfg.width;
  world.baseDistancePx += prevWidth - 88;
  world.score += PLAYER.stageBonus;

  if (world.stageIndex + 1 >= STAGES.length) {
    world.score += PLAYER.escapeBonus + world.lives * PLAYER.lifeBonus;
    world.distanceMeters = Math.round(world.baseDistancePx / PIXELS_PER_METER);
    world.state = 'escaped';
    world.alarmLevel = 'safe';
    world.events.push('win');
    spawnConfetti(world, world.turkey.x, world.turkey.y, 44);
    return;
  }

  world.stageIndex += 1;
  world.stage = buildStageLayout(world.stageIndex, world.rng);
  world.maxStageX = 88;
  world.turkey.x = 88;
  world.turkey.y = 385;
  world.turkey.vx = 0;
  world.turkey.vy = 0;
  world.turkey.dashTimer = 0;
  world.turkey.invulnTimer = 0.8;
  world.turkey.hidden = false;
  world.turkey.trail = [];
  world.camX = 0;
  world.alarmLevel = 'safe';
  world.stageBannerTimer = 2.2;
  world.stageBannerText = world.stage.cfg.name;
  world.popups.push({
    x: 190,
    y: 330,
    text: `+${PLAYER.stageBonus} ${world.stage.cfg.shortName}!`,
    color: PALETTE.goldBright,
    life: 1.4,
    maxLife: 1.4,
  });
  world.events.push('stageClear');
  world.events.push('gobble');
}

function spawnFeathers(world, x, y, count, speedScale = 1) {
  for (let i = 0; i < count; i++) {
    const a = randRange(world.rng, 0, Math.PI * 2);
    const spd = randRange(world.rng, 45, 160) * speedScale;
    world.particles.push({
      kind: 'feather',
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      rot: a,
      vrot: randRange(world.rng, -6, 6),
      size: randRange(world.rng, 6, 11),
      color: PALETTE.feathers[Math.floor(world.rng() * PALETTE.feathers.length)],
      life: randRange(world.rng, 0.35, 0.75),
      maxLife: 0.75,
    });
  }
}

function spawnSparkles(world, x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const a = randRange(world.rng, 0, Math.PI * 2);
    const spd = randRange(world.rng, 35, 115);
    world.particles.push({
      kind: 'spark',
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      rot: 0,
      vrot: 0,
      size: randRange(world.rng, 3, 6),
      color,
      life: randRange(world.rng, 0.25, 0.55),
      maxLife: 0.55,
    });
  }
}

function spawnConfetti(world, x, y, count) {
  const colors = [PALETTE.gold, PALETTE.orange, PALETTE.crimson, PALETTE.safeGreen, PALETTE.cream];
  for (let i = 0; i < count; i++) {
    const a = randRange(world.rng, 0, Math.PI * 2);
    const spd = randRange(world.rng, 55, 220);
    world.particles.push({
      kind: 'confetti',
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 40,
      rot: randRange(world.rng, 0, Math.PI * 2),
      vrot: randRange(world.rng, -8, 8),
      size: randRange(world.rng, 5, 10),
      color: colors[Math.floor(world.rng() * colors.length)],
      life: randRange(world.rng, 0.9, 1.8),
      maxLife: 1.8,
    });
  }
}

function hurtTurkey(world, fromX, fromY, sourceFarmer = null) {
  const t = world.turkey;
  if (t.invulnTimer > 0 || t.dashTimer > 0 || world.state !== 'playing') return;

  world.lives -= 1;
  world.events.push('caught');
  world.shakeTimer = 0.28;
  world.shakePower = 9;
  spawnFeathers(world, t.x, t.y, 16, 1.3);

  const dx = t.x - fromX;
  const dy = t.y - fromY;
  const dist = Math.hypot(dx, dy) || 1;
  t.x += (dx / dist) * 28;
  t.y += (dy / dist) * 28;

  if (sourceFarmer) {
    sourceFarmer.stunTimer = FARMER.stunOnHit;
  }

  world.popups.push({
    x: t.x,
    y: t.y - 26,
    text: world.lives > 0 ? 'OUCH!' : 'CAUGHT!',
    color: PALETTE.redAlert,
    life: 0.95,
    maxLife: 0.95,
  });

  if (world.lives <= 0) {
    world.lives = 0;
    world.state = 'caught';
    return;
  }

  t.invulnTimer = PLAYER.hitInvuln;
}

function farmerCanSeeTurkey(farmer, turkey, walls) {
  if (turkey.hidden) return false;
  const dx = turkey.x - farmer.x;
  const dy = turkey.y - farmer.y;
  const dist = Math.hypot(dx, dy);
  if (dist > farmer.coneRange) return false;
  const toTurkey = Math.atan2(dy, dx);
  const diff = Math.abs(wrapAngle(toTurkey - farmer.angle));
  const inCone = diff <= farmer.coneHalfAngle;
  const tooClose = dist <= FARMER.closeSenseRadius && (Math.abs(turkey.vx) > 5 || Math.abs(turkey.vy) > 5);
  if (!inCone && !tooClose) return false;
  return hasLineOfSight(farmer.x, farmer.y, turkey.x, turkey.y, walls);
}

function moveFarmerToward(farmer, tx, ty, speed, dt, walls, stageWidth) {
  const dx = tx - farmer.x;
  const dy = ty - farmer.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) return true;

  const dirX = dx / dist;
  const dirY = dy / dist;
  const step = Math.min(dist, speed * dt);

  // Move axis by axis so farmers smoothly slide around fences and counters.
  const prevX = farmer.x;
  const prevY = farmer.y;
  farmer.x += dirX * step;
  for (let i = 0; i < walls.length; i++) resolveCircleRect(farmer, walls[i]);
  farmer.y += dirY * step;
  for (let i = 0; i < walls.length; i++) resolveCircleRect(farmer, walls[i]);

  // If corner-blocked on primary axis, nudge along perpendicular to glide past edges.
  const moved = Math.hypot(farmer.x - prevX, farmer.y - prevY);
  if (moved < step * 0.25 && dist > 20) {
    const side = (Math.abs(dirX) >= Math.abs(dirY)) ? (dy >= 0 ? 1 : -1) : (dx >= 0 ? 1 : -1);
    if (Math.abs(dirX) >= Math.abs(dirY)) farmer.y += side * speed * dt * 0.75;
    else farmer.x += side * speed * dt * 0.75;
    for (let i = 0; i < walls.length; i++) resolveCircleRect(farmer, walls[i]);
  }

  farmer.x = clamp(farmer.x, FIELD.left + farmer.radius, stageWidth - FIELD.left - farmer.radius);
  farmer.y = clamp(farmer.y, FIELD.top + farmer.radius, FIELD.bottom - farmer.radius);
  farmer.walkPhase += dt * (speed / 22);
  return Math.hypot(tx - farmer.x, ty - farmer.y) < 14;
}

function updateFarmers(world, dt) {
  const { stage, turkey } = world;
  let worst = 'safe';

  for (let i = 0; i < stage.farmers.length; i++) {
    const f = stage.farmers[i];
    if (f.stunTimer > 0) {
      f.stunTimer = Math.max(0, f.stunTimer - dt);
      if (f.state === 'chase') worst = 'chase';
      continue;
    }

    const sees = farmerCanSeeTurkey(f, turkey, stage.walls);
    const toTurkey = Math.atan2(turkey.y - f.y, turkey.x - f.x);
    const distToTurkey = Math.hypot(turkey.x - f.x, turkey.y - f.y);

    if (f.state === 'patrol') {
      const wp = f.waypoints[f.wpIndex];
      const desired = Math.atan2(wp.y - f.y, wp.x - f.x);
      f.angle = lerpAngle(f.angle, desired, dt * 6);
      const arrived = moveFarmerToward(f, wp.x, wp.y, f.patrolSpeed, dt, stage.walls, stage.cfg.width);
      if (arrived) f.wpIndex = (f.wpIndex + 1) % f.waypoints.length;
      f.alertness = Math.max(0, f.alertness - FARMER.alertDecay * dt);

      if (sees) {
        f.state = 'suspicious';
        f.lastSeenX = turkey.x;
        f.lastSeenY = turkey.y;
        f.loseSightTimer = 0;
      }
    } else if (f.state === 'suspicious') {
      if (sees) {
        f.lastSeenX = turkey.x;
        f.lastSeenY = turkey.y;
        f.loseSightTimer = 0;
        f.angle = lerpAngle(f.angle, toTurkey, dt * 8);
        const proximityBoost = 1 + clamp(1 - distToTurkey / f.coneRange, 0, 1) * 1.4;
        f.alertness = Math.min(1, f.alertness + FARMER.alertGainBase * proximityBoost * dt);
        moveFarmerToward(f, turkey.x, turkey.y, f.patrolSpeed * 0.72, dt, stage.walls, stage.cfg.width);
        if (f.alertness >= 1) {
          f.state = 'chase';
          world.events.push('alarm');
        }
      } else {
        f.loseSightTimer += dt;
        f.alertness = Math.max(0, f.alertness - FARMER.alertDecay * 0.9 * dt);
        if (f.loseSightTimer >= FARMER.loseSightDelay) {
          if (f.alertness > 0.35) {
            f.state = 'search';
            f.searchTimer = FARMER.searchDuration * 0.75;
            f.searchBaseAngle = f.angle;
          } else {
            f.state = 'patrol';
          }
        }
      }
    } else if (f.state === 'chase') {
      if (sees) {
        f.lastSeenX = turkey.x;
        f.lastSeenY = turkey.y;
        f.loseSightTimer = 0;
        f.alertness = 1;
        f.angle = lerpAngle(f.angle, toTurkey, dt * 11);
        moveFarmerToward(f, turkey.x, turkey.y, f.chaseSpeed, dt, stage.walls, stage.cfg.width);
      } else {
        f.loseSightTimer += dt;
        f.angle = lerpAngle(f.angle, Math.atan2(f.lastSeenY - f.y, f.lastSeenX - f.x), dt * 8);
        moveFarmerToward(f, f.lastSeenX, f.lastSeenY, f.chaseSpeed * 0.9, dt, stage.walls, stage.cfg.width);
        if (f.loseSightTimer >= FARMER.loseSightDelay) {
          f.state = 'search';
          f.searchTimer = FARMER.searchDuration;
          f.searchBaseAngle = f.angle;
        }
      }
    } else if (f.state === 'search') {
      if (sees) {
        f.state = 'chase';
        f.alertness = 1;
        f.lastSeenX = turkey.x;
        f.lastSeenY = turkey.y;
        f.loseSightTimer = 0;
        world.events.push('alarm');
      } else {
        const atLast = moveFarmerToward(f, f.lastSeenX, f.lastSeenY, f.patrolSpeed * 1.25, dt, stage.walls, stage.cfg.width);
        if (atLast) {
          f.searchTimer -= dt;
          f.angle = f.searchBaseAngle + Math.sin((FARMER.searchDuration - f.searchTimer) * 3.4) * 0.95;
        } else {
          f.searchTimer -= dt * 0.45;
          f.angle = lerpAngle(f.angle, Math.atan2(f.lastSeenY - f.y, f.lastSeenX - f.x), dt * 7);
        }
        f.alertness = clamp(f.searchTimer / FARMER.searchDuration, 0, 1);
        if (f.searchTimer <= 0) {
          f.state = 'patrol';
          f.alertness = 0;
        }
      }
    }

    // Farmer contact catches turkey (unless hidden inside hay and farmer is not right on top, or dashing/invuln).
    const catchDist = f.radius + turkey.radius - 4;
    const nowDist = Math.hypot(turkey.x - f.x, turkey.y - f.y);
    if (nowDist < catchDist && (!turkey.hidden || nowDist < 22)) {
      hurtTurkey(world, f.x, f.y, f);
    }

    if (f.state === 'chase') worst = 'chase';
    else if (f.state === 'search' && worst !== 'chase') worst = 'search';
    else if (f.state === 'suspicious' && worst === 'safe') worst = 'suspicious';
  }

  world.alarmLevel = worst;
}

function updateHazards(world, dt) {
  const { stage, turkey, time } = world;

  for (let i = 0; i < stage.ovens.length; i++) {
    const o = stage.ovens[i];
    const cycle = (time + o.phase) % o.period;
    if (cycle < 1.6) {
      o.state = 'idle';
      o.heat = 0;
    } else if (cycle < 2.6) {
      o.state = 'warning';
      o.heat = (cycle - 1.6) / 1.0;
    } else {
      o.state = 'active';
      o.heat = 1;
      if (world.rng() < dt * 8) {
        world.particles.push({
          kind: 'spark',
          x: o.x + randRange(world.rng, 8, o.w - 8),
          y: o.y + randRange(world.rng, 8, o.h - 8),
          vx: randRange(world.rng, -15, 15),
          vy: randRange(world.rng, -55, -20),
          rot: 0,
          vrot: 0,
          size: randRange(world.rng, 2.5, 4.5),
          color: world.rng() < 0.5 ? PALETTE.goldBright : PALETTE.ovenHot,
          life: 0.35,
          maxLife: 0.35,
        });
      }
      if (
        turkey.x + turkey.radius * 0.6 > o.x &&
        turkey.x - turkey.radius * 0.6 < o.x + o.w &&
        turkey.y + turkey.radius * 0.6 > o.y &&
        turkey.y - turkey.radius * 0.6 < o.y + o.h
      ) {
        hurtTurkey(world, o.x + o.w * 0.5, o.y + o.h * 0.5);
      }
    }
  }

  for (let i = 0; i < stage.knives.length; i++) {
    const k = stage.knives[i];
    if (k.kind === 'swing') {
      k.angle = k.baseAngle + Math.sin(time * k.speed + k.phase) * k.arcAmp;
      const bladeStartX = k.ax + Math.cos(k.angle) * (k.length * 0.35);
      const bladeStartY = k.ay + Math.sin(k.angle) * (k.length * 0.35);
      k.tipX = k.ax + Math.cos(k.angle) * k.length;
      k.tipY = k.ay + Math.sin(k.angle) * k.length;
      const d = distPointToSegment(turkey.x, turkey.y, bladeStartX, bladeStartY, k.tipX, k.tipY);
      if (d < turkey.radius + 9) {
        hurtTurkey(world, k.tipX, k.tipY);
      }
    } else {
      const cycle = (time + k.phase) % k.period;
      if (cycle < 1.35) {
        k.state = 'up';
        k.height = 1;
        k.progress = 0;
      } else if (cycle < 2.25) {
        k.state = 'telegraph';
        k.height = 1;
        k.progress = (cycle - 1.35) / 0.9;
      } else if (cycle < 2.45) {
        k.state = 'drop';
        k.progress = (cycle - 2.25) / 0.2;
        k.height = 1 - k.progress;
      } else if (cycle < 3.05) {
        k.state = 'stuck';
        k.height = 0;
        k.progress = 1;
      } else {
        k.state = 'lift';
        k.progress = (cycle - 3.05) / 0.35;
        k.height = k.progress;
      }
      if ((k.state === 'drop' && k.height < 0.35) || k.state === 'stuck') {
        const d = Math.hypot(turkey.x - k.x, turkey.y - k.y);
        if (d < k.radius + turkey.radius - 6) {
          hurtTurkey(world, k.x, k.y);
        }
      }
    }
  }
}

function updateParticles(world, dt) {
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      world.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.94;
    p.vy *= 0.94;
    if (p.kind === 'confetti') p.vy += 90 * dt;
    p.rot += p.vrot * dt;
  }

  for (let i = world.popups.length - 1; i >= 0; i--) {
    const pop = world.popups[i];
    pop.life -= dt;
    pop.y -= 34 * dt;
    if (pop.life <= 0) world.popups.splice(i, 1);
  }

  for (let i = 0; i < world.ambientLeaves.length; i++) {
    const lf = world.ambientLeaves[i];
    lf.x += lf.vx * dt;
    lf.y += lf.vy * dt;
    lf.rot += lf.vrot * dt;
    if (lf.x < -20) lf.x = WIDTH + 20;
    if (lf.y > 740) lf.y = -20;
  }
}

export function stepWorld(world, input, dt) {
  world.events = [];

  if (world.state === 'title') {
    world.titleTime += dt;
    updateParticles(world, dt);
    const clickedStart = input.click && pointInRect(input.click.x, input.click.y, UI_BUTTONS.start);
    if (input.start || input.dash || clickedStart) {
      startGame(world);
    }
    return world.events;
  }

  if (world.state === 'paused') {
    const clickedResume = input.click && pointInRect(input.click.x, input.click.y, UI_BUTTONS.resume);
    const clickedRestart = input.click && pointInRect(input.click.x, input.click.y, UI_BUTTONS.pauseRestart);
    if (input.pause || clickedResume) {
      world.state = 'playing';
    } else if (input.restart || clickedRestart) {
      startGame(world);
    }
    return world.events;
  }

  if (world.state === 'caught' || world.state === 'escaped') {
    world.titleTime += dt;
    updateParticles(world, dt);
    const clickedRestart = input.click && pointInRect(input.click.x, input.click.y, UI_BUTTONS.restart);
    if (input.restart || input.start || clickedRestart) {
      startGame(world);
    }
    return world.events;
  }

  // Playing state
  if (input.pause) {
    world.state = 'paused';
    return world.events;
  }
  if (input.restart) {
    startGame(world);
    return world.events;
  }

  world.time += dt;
  if (world.stageBannerTimer > 0) world.stageBannerTimer = Math.max(0, world.stageBannerTimer - dt);
  if (world.shakeTimer > 0) world.shakeTimer = Math.max(0, world.shakeTimer - dt);

  const t = world.turkey;
  const stage = world.stage;

  if (t.invulnTimer > 0) t.invulnTimer = Math.max(0, t.invulnTimer - dt);
  t.dashMeter = Math.min(PLAYER.dashMax, t.dashMeter + PLAYER.dashPassiveRate * dt);

  let mx = input.dx || 0;
  let my = input.dy || 0;
  const mLen = Math.hypot(mx, my);
  if (mLen > 0) {
    mx /= mLen;
    my /= mLen;
  }

  if (input.dash && t.dashTimer <= 0 && t.dashMeter >= PLAYER.dashCost) {
    t.dashMeter -= PLAYER.dashCost;
    t.dashTimer = PLAYER.dashDuration;
    t.invulnTimer = Math.max(t.invulnTimer, PLAYER.dashDuration + PLAYER.dashGrace);
    if (mLen > 0) {
      t.dashDirX = mx;
      t.dashDirY = my;
    } else {
      t.dashDirX = Math.cos(t.angle);
      t.dashDirY = Math.sin(t.angle);
    }
    t.angle = Math.atan2(t.dashDirY, t.dashDirX);
    world.events.push('dash');
    world.events.push('gobble');
    spawnFeathers(world, t.x, t.y, 10, 1.15);
    world.popups.push({
      x: t.x,
      y: t.y - 26,
      text: 'GOBBLE DASH!',
      color: PALETTE.goldBright,
      life: 0.7,
      maxLife: 0.7,
    });
  }

  if (t.dashTimer > 0) {
    t.dashTimer = Math.max(0, t.dashTimer - dt);
    t.vx = t.dashDirX * PLAYER.dashSpeed;
    t.vy = t.dashDirY * PLAYER.dashSpeed;
    t.walkPhase += dt * 26;
    t.trail.push({ x: t.x, y: t.y, angle: t.angle, alpha: 0.55 });
    if (t.trail.length > 7) t.trail.shift();
    if (world.rng() < dt * 28) spawnFeathers(world, t.x, t.y, 1, 0.55);
  } else {
    t.vx = mx * PLAYER.speed;
    t.vy = my * PLAYER.speed;
    if (mLen > 0) {
      t.angle = lerpAngle(t.angle, Math.atan2(my, mx), dt * 15);
      t.walkPhase += dt * 13;
    }
  }

  for (let i = t.trail.length - 1; i >= 0; i--) {
    t.trail[i].alpha -= dt * 2.2;
    if (t.trail[i].alpha <= 0) t.trail.splice(i, 1);
  }

  // Move turkey & resolve fence/wall collisions
  t.x += t.vx * dt;
  for (let i = 0; i < stage.walls.length; i++) resolveCircleRect(t, stage.walls[i]);
  t.y += t.vy * dt;
  for (let i = 0; i < stage.walls.length; i++) resolveCircleRect(t, stage.walls[i]);

  t.x = clamp(t.x, FIELD.left + t.radius, stage.cfg.width - FIELD.left - t.radius);
  t.y = clamp(t.y, FIELD.top + t.radius, FIELD.bottom - t.radius);

  // Check hay bale hiding (breaks farmer line-of-sight when inside hay and not actively dashing)
  t.hidden = false;
  if (t.dashTimer <= 0) {
    for (let i = 0; i < stage.hayBales.length; i++) {
      const b = stage.hayBales[i];
      if (t.x >= b.x + 4 && t.x <= b.x + b.w - 4 && t.y >= b.y + 4 && t.y <= b.y + b.h - 4) {
        t.hidden = true;
        break;
      }
    }
  }

  // Corn pickups
  for (let i = 0; i < stage.corns.length; i++) {
    const c = stage.corns[i];
    if (c.collected) continue;
    if (Math.hypot(t.x - c.x, t.y - c.y) < t.radius + 17) {
      c.collected = true;
      world.score += PLAYER.cornScore;
      t.dashMeter = Math.min(PLAYER.dashMax, t.dashMeter + PLAYER.cornCharge);
      world.events.push('corn');
      spawnSparkles(world, c.x, c.y, PALETTE.cornBright, 8);
      world.popups.push({
        x: c.x,
        y: c.y - 16,
        text: `+${PLAYER.cornScore}`,
        color: PALETTE.cornBright,
        life: 0.75,
        maxLife: 0.75,
      });
    }
  }

  // Update distance & camera
  if (t.x > world.maxStageX) {
    world.maxStageX = t.x;
  }
  world.distanceMeters = Math.max(
    world.distanceMeters,
    Math.round((world.baseDistancePx + (world.maxStageX - 88)) / PIXELS_PER_METER),
  );

  const targetCam = clamp(t.x - 420, 0, stage.cfg.width - WIDTH);
  world.camX += (targetCam - world.camX) * clamp(dt * 8, 0, 1);

  updateFarmers(world, dt);
  updateHazards(world, dt);
  updateParticles(world, dt);

  // Check stage exit gate on right edge
  if (world.state === 'playing' && pointInRect(t.x + t.radius * 0.5, t.y, stage.exit)) {
    advanceStage(world);
  }

  return world.events;
}
