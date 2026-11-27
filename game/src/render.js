// Top-down 2D canvas renderer for Gobble Dash (1280x720, original procedural art).

import {
  WIDTH,
  HEIGHT,
  HUD_HEIGHT,
  FIELD,
  PLAYER,
  PALETTE,
  UI_BUTTONS,
} from './config.js';
import { castVisionRay } from './world.js';

function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawHeart(ctx, cx, cy, size, filled) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.moveTo(0, size * 0.35);
  ctx.bezierCurveTo(-size * 0.9, -size * 0.2, -size * 0.85, -size * 0.95, 0, -size * 0.4);
  ctx.bezierCurveTo(size * 0.85, -size * 0.95, size * 0.9, -size * 0.2, 0, size * 0.35);
  ctx.closePath();
  ctx.fillStyle = filled ? '#e0352b' : 'rgba(90, 50, 35, 0.45)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = filled ? '#ffb399' : '#6e4530';
  ctx.stroke();
  if (filled) {
    ctx.fillStyle = 'rgba(255, 240, 220, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-size * 0.28, -size * 0.32, size * 0.14, size * 0.09, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawStageBackground(ctx, stage, camX, time) {
  const cfg = stage.cfg;
  const startX = Math.floor(camX / 80) * 80;
  const endX = camX + WIDTH + 80;

  if (cfg.id === 'farmyard') {
    ctx.fillStyle = cfg.groundA;
    ctx.fillRect(camX, HUD_HEIGHT, WIDTH, HEIGHT - HUD_HEIGHT);
    ctx.fillStyle = cfg.groundB;
    for (let x = startX; x < endX; x += 120) {
      ctx.fillRect(x, HUD_HEIGHT, 60, HEIGHT - HUD_HEIGHT);
    }

    // Winding autumn dirt track across the yard
    ctx.fillStyle = cfg.pathColor;
    ctx.beginPath();
    ctx.moveTo(0, 325);
    for (let x = 0; x <= cfg.width; x += 160) {
      const y = 375 + Math.sin(x * 0.0045) * 44;
      ctx.lineTo(x, y - 58);
    }
    for (let x = cfg.width; x >= 0; x -= 160) {
      const y = 375 + Math.sin(x * 0.0045) * 44;
      ctx.lineTo(x, y + 58);
    }
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(72, 46, 20, 0.32)';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Subtle grass tufts
    ctx.strokeStyle = 'rgba(176, 146, 62, 0.35)';
    ctx.lineWidth = 2;
    for (let x = startX; x < endX; x += 90) {
      for (let y = HUD_HEIGHT + 45; y < HEIGHT - 35; y += 110) {
        const ox = ((x * 13 + y * 7) % 37) - 18;
        ctx.beginPath();
        ctx.moveTo(x + ox, y);
        ctx.lineTo(x + ox - 5, y - 8);
        ctx.moveTo(x + ox, y);
        ctx.lineTo(x + ox + 4, y - 9);
        ctx.stroke();
      }
    }
  } else if (cfg.id === 'barn') {
    ctx.fillStyle = cfg.groundA;
    ctx.fillRect(camX, HUD_HEIGHT, WIDTH, HEIGHT - HUD_HEIGHT);
    const plankH = 38;
    for (let y = HUD_HEIGHT; y < HEIGHT; y += plankH) {
      const idx = Math.floor((y - HUD_HEIGHT) / plankH);
      ctx.fillStyle = idx % 2 === 0 ? cfg.groundA : cfg.groundB;
      ctx.fillRect(camX, y, WIDTH, plankH);
      ctx.strokeStyle = 'rgba(34, 18, 8, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(camX, y);
      ctx.lineTo(camX + WIDTH, y);
      ctx.stroke();
      for (let x = startX + (idx % 2) * 90; x < endX; x += 180) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + plankH);
        ctx.stroke();
        ctx.fillStyle = 'rgba(28, 15, 7, 0.55)';
        ctx.fillRect(x + 5, y + 7, 3, 3);
        ctx.fillRect(x + 5, y + plankH - 10, 3, 3);
      }
    }

    // Overhead rafter shadow bands
    ctx.fillStyle = 'rgba(22, 10, 4, 0.16)';
    for (let x = Math.floor(camX / 300) * 300; x < endX; x += 300) {
      ctx.fillRect(x, HUD_HEIGHT, 26, HEIGHT - HUD_HEIGHT);
    }
  } else {
    // Stage 3: Kitchen terracotta and cream checkerboard tiles
    const tile = 56;
    const tx0 = Math.floor(camX / tile) * tile;
    for (let x = tx0; x < endX; x += tile) {
      const ix = Math.floor(x / tile);
      for (let y = HUD_HEIGHT; y < HEIGHT; y += tile) {
        const iy = Math.floor((y - HUD_HEIGHT) / tile);
        ctx.fillStyle = (ix + iy) % 2 === 0 ? cfg.groundA : cfg.groundB;
        ctx.fillRect(x, y, tile, tile);
      }
    }
    ctx.strokeStyle = 'rgba(65, 34, 18, 0.25)';
    ctx.lineWidth = 1;
    for (let x = tx0; x < endX; x += tile) {
      ctx.beginPath();
      ctx.moveTo(x, HUD_HEIGHT);
      ctx.lineTo(x, HEIGHT);
      ctx.stroke();
    }
    for (let y = HUD_HEIGHT; y < HEIGHT; y += tile) {
      ctx.beginPath();
      ctx.moveTo(camX, y);
      ctx.lineTo(camX + WIDTH, y);
      ctx.stroke();
    }
  }

  // Border walls at top and bottom of field
  ctx.fillStyle = cfg.wallEdge;
  ctx.fillRect(camX, HUD_HEIGHT, WIDTH, FIELD.top - HUD_HEIGHT);
  ctx.fillRect(camX, FIELD.bottom, WIDTH, HEIGHT - FIELD.bottom);
  ctx.fillStyle = cfg.wallColor;
  ctx.fillRect(camX, HUD_HEIGHT + 3, WIDTH, FIELD.top - HUD_HEIGHT - 6);
  ctx.fillRect(camX, FIELD.bottom + 3, WIDTH, HEIGHT - FIELD.bottom - 6);

  // Decorative stage props (autumn leaves, pumpkins, lantern glow, straw)
  for (let i = 0; i < stage.props.length; i++) {
    const p = stage.props[i];
    if (p.x < camX - 90 || p.x > camX + WIDTH + 90) continue;
    if (p.kind === 'leaf') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (p.kind === 'pumpkin') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(2, 4, p.size * 1.05, p.size * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d9661f';
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.86, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#9c3e10';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size * 0.5, p.size * 0.84, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#4c6626';
      ctx.fillRect(-2, -p.size * 0.45, 4, 6);
      ctx.restore();
    } else if (p.kind === 'lantern') {
      const pulse = 0.85 + Math.sin(time * 3.5 + p.x) * 0.15;
      const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 78 * pulse);
      g.addColorStop(0, 'rgba(255, 208, 102, 0.28)');
      g.addColorStop(1, 'rgba(255, 160, 40, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 78 * pulse, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'straw') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.strokeStyle = 'rgba(225, 185, 86, 0.42)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-p.size, 0);
      ctx.lineTo(p.size, 0);
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawExitGate(ctx, stage, time) {
  const ex = stage.exit;
  const pulse = 0.65 + Math.sin(time * 5) * 0.35;
  const label = stage.cfg.index === 0 ? 'TO BARN' : stage.cfg.index === 1 ? 'TO KITCHEN' : 'FREEDOM!';

  ctx.save();
  const glow = ctx.createLinearGradient(ex.x - 45, 0, ex.x + ex.w, 0);
  glow.addColorStop(0, 'rgba(127, 224, 88, 0)');
  glow.addColorStop(1, `rgba(127, 224, 88, ${0.38 + pulse * 0.25})`);
  ctx.fillStyle = glow;
  ctx.fillRect(ex.x - 45, ex.y - 10, ex.w + 55, ex.h + 20);

  roundRect(ctx, ex.x, ex.y, ex.w, ex.h, 8);
  ctx.fillStyle = 'rgba(42, 92, 34, 0.72)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = PALETTE.exitGlow;
  ctx.stroke();

  // Animated right chevrons
  const shift = (time * 36) % 18;
  ctx.strokeStyle = PALETTE.goldBright;
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    const cx = ex.x + 12 + ((i * 18 + shift) % 34);
    const cy = ex.y + ex.h * 0.5;
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy - 14);
    ctx.lineTo(cx + 6, cy);
    ctx.lineTo(cx - 6, cy + 14);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(ex.x - 16, ex.y + ex.h * 0.5);
  ctx.rotate(-Math.PI * 0.5);
  ctx.font = 'bold 14px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.cream;
  ctx.fillText(label, 0, 0);
  ctx.restore();
  ctx.restore();
}

function drawOvens(ctx, ovens, camX, time) {
  for (let i = 0; i < ovens.length; i++) {
    const o = ovens[i];
    if (o.x + o.w < camX - 20 || o.x > camX + WIDTH + 20) continue;

    ctx.save();
    roundRect(ctx, o.x, o.y, o.w, o.h, 8);
    ctx.fillStyle = PALETTE.ovenFrame;
    ctx.fill();

    // Inner heating bed
    const inset = 7;
    roundRect(ctx, o.x + inset, o.y + inset, o.w - inset * 2, o.h - inset * 2, 5);
    if (o.state === 'idle') {
      ctx.fillStyle = PALETTE.ovenGrate;
    } else if (o.state === 'warning') {
      const flash = 0.55 + Math.sin(time * 22) * 0.3;
      ctx.fillStyle = `rgba(242, 124, 30, ${0.35 + o.heat * flash * 0.65})`;
    } else {
      const grad = ctx.createRadialGradient(
        o.x + o.w * 0.5, o.y + o.h * 0.5, 6,
        o.x + o.w * 0.5, o.y + o.h * 0.5, o.w * 0.6,
      );
      grad.addColorStop(0, '#fff07c');
      grad.addColorStop(0.45, PALETTE.ovenHot);
      grad.addColorStop(1, '#8c1708');
      ctx.fillStyle = grad;
    }
    ctx.fill();

    // Cast iron grate bars
    ctx.strokeStyle = o.state === 'active' ? '#4a1b10' : '#4a3d38';
    ctx.lineWidth = 4;
    for (let gx = o.x + 16; gx < o.x + o.w - 10; gx += 14) {
      ctx.beginPath();
      ctx.moveTo(gx, o.y + 8);
      ctx.lineTo(gx, o.y + o.h - 8);
      ctx.stroke();
    }

    // Active flames or warning border
    if (o.state === 'active') {
      ctx.strokeStyle = PALETTE.goldBright;
      ctx.lineWidth = 2.5;
      roundRect(ctx, o.x + 2, o.y + 2, o.w - 4, o.h - 4, 7);
      ctx.stroke();
      for (let f = 0; f < 4; f++) {
        const fx = o.x + 18 + f * 15;
        const fy = o.y + o.h * 0.5 + Math.sin(time * 14 + f * 1.7) * 8;
        ctx.fillStyle = 'rgba(255, 224, 110, 0.82)';
        ctx.beginPath();
        ctx.moveTo(fx - 6, fy + 8);
        ctx.quadraticCurveTo(fx, fy - 14, fx + 6, fy + 8);
        ctx.closePath();
        ctx.fill();
      }
    } else if (o.state === 'warning') {
      ctx.strokeStyle = PALETTE.ovenWarn;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      roundRect(ctx, o.x + 2, o.y + 2, o.w - 4, o.h - 4, 7);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }
}

function drawWalls(ctx, stage, camX) {
  const { walls, cfg, props } = stage;
  for (let i = 0; i < walls.length; i++) {
    const w = walls[i];
    if (w.x + w.w < camX - 20 || w.x > camX + WIDTH + 20) continue;

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    roundRect(ctx, w.x + 5, w.y + 6, w.w, w.h, 5);
    ctx.fill();

    // Wall body
    roundRect(ctx, w.x, w.y, w.w, w.h, 4);
    ctx.fillStyle = cfg.wallColor;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = cfg.wallEdge;
    ctx.stroke();

    if (w.kind === 'fence') {
      // Fence posts and rails
      ctx.fillStyle = '#996030';
      if (w.h > w.w) {
        for (let py = w.y + 8; py < w.y + w.h - 6; py += 44) {
          ctx.fillRect(w.x + 4, py, w.w - 8, 12);
        }
      } else {
        for (let px = w.x + 8; px < w.x + w.w - 6; px += 46) {
          ctx.fillRect(px, w.y + 4, 12, w.h - 8);
        }
      }
    } else if (w.kind === 'timber') {
      ctx.strokeStyle = 'rgba(230, 175, 110, 0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(w.x + 5, w.y + 5, w.w - 10, w.h - 10);
    } else if (w.kind === 'counter') {
      // Butcher block sheen
      ctx.fillStyle = 'rgba(245, 205, 150, 0.22)';
      ctx.fillRect(w.x + 4, w.y + 4, w.w - 8, 7);
    }
  }

  // Kitchen copper pots on counters
  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    if (p.kind !== 'pot' || p.x < camX - 30 || p.x > camX + WIDTH + 30) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = '#8c471e';
    ctx.beginPath();
    ctx.arc(0, 0, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d98a4a';
    ctx.beginPath();
    ctx.arc(-2, -2, p.size * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3b2112';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawHayBale(ctx, b, overlayMode = false) {
  ctx.save();
  if (overlayMode) {
    ctx.globalAlpha = 0.58;
  } else {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    roundRect(ctx, b.x + 5, b.y + 6, b.w, b.h, 9);
    ctx.fill();
  }

  roundRect(ctx, b.x, b.y, b.w, b.h, 8);
  ctx.fillStyle = PALETTE.hayBase;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETTE.hayShade;
  ctx.stroke();

  // Golden top highlight
  roundRect(ctx, b.x + 4, b.y + 4, b.w - 8, b.h * 0.45, 5);
  ctx.fillStyle = PALETTE.hayLight;
  ctx.globalAlpha = overlayMode ? 0.35 : 0.45;
  ctx.fill();
  ctx.globalAlpha = overlayMode ? 0.65 : 1;

  // Straw texture strokes
  ctx.strokeStyle = PALETTE.hayShade;
  ctx.lineWidth = 1.5;
  for (let sx = b.x + 10; sx < b.x + b.w - 10; sx += 11) {
    ctx.beginPath();
    ctx.moveTo(sx, b.y + 6);
    ctx.lineTo(sx + 4, b.y + b.h - 6);
    ctx.stroke();
  }

  // Twine bindings
  ctx.strokeStyle = PALETTE.hayTwine;
  ctx.lineWidth = 3;
  const t1 = b.x + b.w * 0.28;
  const t2 = b.x + b.w * 0.72;
  ctx.beginPath();
  ctx.moveTo(t1, b.y + 1);
  ctx.lineTo(t1, b.y + b.h - 1);
  ctx.moveTo(t2, b.y + 1);
  ctx.lineTo(t2, b.y + b.h - 1);
  ctx.stroke();
  ctx.restore();
}

function drawCorns(ctx, corns, camX, time) {
  for (let i = 0; i < corns.length; i++) {
    const c = corns[i];
    if (c.collected || c.x < camX - 30 || c.x > camX + WIDTH + 30) continue;
    const bobY = Math.sin(time * 4.5 + c.bob) * 3.5;

    ctx.save();
    ctx.translate(c.x, c.y + bobY);

    // Warm golden aura
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
    glow.addColorStop(0, 'rgba(255, 224, 110, 0.55)');
    glow.addColorStop(1, 'rgba(255, 190, 50, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(-0.45);
    // Green husks
    ctx.fillStyle = PALETTE.cornHusk;
    ctx.beginPath();
    ctx.ellipse(-6, 5, 11, 5, -0.5, 0, Math.PI * 2);
    ctx.ellipse(6, 5, 11, 5, 0.5, 0, Math.PI * 2);
    ctx.fill();

    // Golden cob
    ctx.fillStyle = PALETTE.cornGold;
    ctx.beginPath();
    ctx.ellipse(0, -1, 7.5, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b57b14';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Kernel sparkle dots
    ctx.fillStyle = PALETTE.cornBright;
    for (let ky = -8; ky <= 6; ky += 5) {
      ctx.fillRect(-3.5, ky, 2.5, 2.5);
      ctx.fillRect(1, ky + 1, 2.5, 2.5);
    }
    ctx.restore();
  }
}

function drawVisionCone(ctx, farmer, walls) {
  const rays = 18;
  const start = farmer.angle - farmer.coneHalfAngle;
  const span = farmer.coneHalfAngle * 2;
  const pts = [];
  for (let i = 0; i <= rays; i++) {
    const a = start + (span * i) / rays;
    pts.push(castVisionRay(farmer.x, farmer.y, a, farmer.coneRange, walls));
  }

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(farmer.x, farmer.y);
  for (let i = 0; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();

  const isChase = farmer.state === 'chase';
  const isHot = farmer.state === 'suspicious' || farmer.state === 'search';
  const grad = ctx.createRadialGradient(farmer.x, farmer.y, 12, farmer.x, farmer.y, farmer.coneRange);
  if (isChase) {
    grad.addColorStop(0, 'rgba(255, 42, 34, 0.52)');
    grad.addColorStop(0.7, 'rgba(235, 36, 26, 0.28)');
    grad.addColorStop(1, 'rgba(220, 28, 20, 0.06)');
  } else if (isHot) {
    grad.addColorStop(0, 'rgba(255, 178, 36, 0.45)');
    grad.addColorStop(0.75, 'rgba(255, 152, 24, 0.24)');
    grad.addColorStop(1, 'rgba(255, 145, 20, 0.05)');
  } else {
    grad.addColorStop(0, 'rgba(255, 224, 88, 0.36)');
    grad.addColorStop(0.75, 'rgba(245, 198, 58, 0.18)');
    grad.addColorStop(1, 'rgba(240, 188, 48, 0.03)');
  }
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.strokeStyle = isChase
    ? 'rgba(255, 70, 56, 0.85)'
    : isHot
      ? 'rgba(255, 184, 48, 0.72)'
      : 'rgba(255, 226, 108, 0.52)';
  ctx.lineWidth = isChase ? 2.5 : 1.7;
  ctx.stroke();
  ctx.restore();
}

function drawFarmer(ctx, f, time) {
  ctx.save();
  ctx.translate(f.x, f.y);

  // Drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  ctx.beginPath();
  ctx.ellipse(2, 6, 20, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.rotate(f.angle);

  const swing = Math.sin(f.walkPhase) * 6;

  // Boots
  ctx.fillStyle = '#3b2416';
  ctx.beginPath();
  ctx.ellipse(swing, -11, 7, 5, 0, 0, Math.PI * 2);
  ctx.ellipse(-swing, 11, 7, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Held pitchfork (farmyard/barn) or carving fork (kitchen)
  ctx.strokeStyle = '#6b4220';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(4, 14);
  ctx.lineTo(30, 14);
  ctx.stroke();
  ctx.strokeStyle = '#cfd8e0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(30, 9);
  ctx.lineTo(38, 9);
  ctx.moveTo(30, 14);
  ctx.lineTo(39, 14);
  ctx.moveTo(30, 19);
  ctx.lineTo(38, 19);
  ctx.moveTo(30, 9);
  ctx.lineTo(30, 19);
  ctx.stroke();

  // Flannel shirt arms & shoulders
  ctx.fillStyle = f.style === 'chef' ? '#f2ece4' : PALETTE.farmerShirt;
  ctx.beginPath();
  ctx.ellipse(0, 0, 14, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2d180e';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Denim overalls bib & straps
  ctx.fillStyle = PALETTE.farmerOveralls;
  ctx.beginPath();
  ctx.ellipse(2, 0, 10, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(6, -6, 2, 0, Math.PI * 2);
  ctx.arc(6, 6, 2, 0, Math.PI * 2);
  ctx.fill();

  // Hands
  ctx.fillStyle = PALETTE.farmerSkin;
  ctx.beginPath();
  ctx.arc(13, 14, 4.5, 0, Math.PI * 2);
  ctx.arc(11, -13, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Hat (straw harvest hat, or chef toque with straw brim in kitchen)
  if (f.style === 'chef') {
    ctx.fillStyle = PALETTE.farmerHat;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#faf5ed';
    ctx.beginPath();
    ctx.arc(-1, 0, 11.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c4b8a8';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else {
    ctx.fillStyle = PALETTE.farmerHat;
    ctx.beginPath();
    ctx.arc(0, 0, 16.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8f621f';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.farmerHatBand;
    ctx.beginPath();
    ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8ba5d';
    ctx.beginPath();
    ctx.arc(0, 0, 8.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Alert indicator above head
  if (f.state !== 'patrol') {
    const bob = Math.sin(time * 12) * 2.5;
    const isChase = f.state === 'chase';
    ctx.fillStyle = isChase ? PALETTE.redAlert : PALETTE.amberAlert;
    ctx.beginPath();
    ctx.arc(0, -34 + bob, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#24120a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = 'bold 16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#1b0d06';
    ctx.fillText(isChase ? '!' : '?', 0, -33 + bob);
  }
  ctx.restore();
}

export function drawTurkeySprite(ctx, x, y, angle, walkPhase, opts = {}) {
  const {
    dashing = false,
    hidden = false,
    scale = 1,
    alpha = 1,
    dizzy = false,
    time = 0,
  } = opts;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;

  // Shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(2, 6, 17, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  if (dashing) {
    ctx.strokeStyle = PALETTE.goldBright;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.rotate(angle);

  // Scurrying orange feet
  const step = Math.sin(walkPhase) * 6;
  ctx.strokeStyle = '#eb8c26';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(step - 2, -10);
  ctx.lineTo(step + 6, -12);
  ctx.moveTo(-step - 2, 10);
  ctx.lineTo(-step + 6, 12);
  ctx.stroke();

  // Autumn tail feather fan (flares wider when dashing)
  const fanCount = 7;
  const fanSpread = dashing ? 1.55 : 1.15;
  for (let i = 0; i < fanCount; i++) {
    const frac = i / (fanCount - 1) - 0.5;
    const fa = Math.PI + frac * fanSpread;
    ctx.save();
    ctx.translate(-9, 0);
    ctx.rotate(fa);
    ctx.fillStyle = PALETTE.feathers[i % PALETTE.feathers.length];
    ctx.beginPath();
    ctx.ellipse(11, 0, 12, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Gold feather tip
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.ellipse(18, 0, 4, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Plump brown body
  ctx.fillStyle = PALETTE.turkeyBody;
  ctx.beginPath();
  ctx.ellipse(-1, 0, 15, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#361a0a';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Animated flapping wings
  const flap = Math.sin(walkPhase * 1.4) * (dashing ? 0.45 : 0.2);
  ctx.fillStyle = PALETTE.turkeyWing;
  ctx.save();
  ctx.translate(-2, -10);
  ctx.rotate(-0.3 - flap);
  ctx.beginPath();
  ctx.ellipse(0, 0, 10, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(-2, 10);
  ctx.rotate(0.3 + flap);
  ctx.beginPath();
  ctx.ellipse(0, 0, 10, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Head
  ctx.fillStyle = PALETTE.turkeyHead;
  ctx.beginPath();
  ctx.arc(13, 0, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2d1508';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Golden beak
  ctx.fillStyle = PALETTE.turkeyBeak;
  ctx.beginPath();
  ctx.moveTo(19, -3.5);
  ctx.lineTo(28, 0);
  ctx.lineTo(19, 3.5);
  ctx.closePath();
  ctx.fill();

  // Red wattle dangling beside beak
  ctx.fillStyle = PALETTE.turkeyWattle;
  ctx.beginPath();
  ctx.ellipse(19, 4.5, 4.5, 3, 0.5, 0, Math.PI * 2);
  ctx.fill();

  // Eyes
  if (dizzy) {
    ctx.strokeStyle = '#fff5e0';
    ctx.lineWidth = 1.6;
    for (const ey of [-3.5, 3.5]) {
      ctx.beginPath();
      ctx.moveTo(13, ey - 2);
      ctx.lineTo(17, ey + 2);
      ctx.moveTo(17, ey - 2);
      ctx.lineTo(13, ey + 2);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(15.5, -3.5, 2.7, 0, Math.PI * 2);
    ctx.arc(15.5, 3.5, 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#150c08';
    ctx.beginPath();
    ctx.arc(16.4, -3.5, 1.35, 0, Math.PI * 2);
    ctx.arc(16.4, 3.5, 1.35, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  if (hidden) {
    const pulse = 0.8 + Math.sin(time * 6) * 0.2;
    ctx.save();
    ctx.globalAlpha = pulse;
    roundRect(ctx, x - 34, y - 42, 68, 20, 6);
    ctx.fillStyle = 'rgba(28, 16, 8, 0.85)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.font = 'bold 11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.goldBright;
    ctx.fillText('HIDDEN', x, y - 32);
    ctx.restore();
  }
}

function drawKnives(ctx, knives, camX, time) {
  for (let i = 0; i < knives.length; i++) {
    const k = knives[i];
    if (k.kind === 'swing') {
      if (k.ax < camX - 150 || k.ax > camX + WIDTH + 150) continue;
      ctx.save();

      // Floor danger swing arc
      ctx.strokeStyle = 'rgba(255, 76, 48, 0.35)';
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.arc(k.ax, k.ay, k.length - 12, k.baseAngle - k.arcAmp, k.baseAngle + k.arcAmp);
      ctx.stroke();
      ctx.setLineDash([]);

      // Pivot bolt
      ctx.fillStyle = '#474f57';
      ctx.beginPath();
      ctx.arc(k.ax, k.ay, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1d2226';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Swinging carving knife
      ctx.translate(k.ax, k.ay);
      ctx.rotate(k.angle);

      // Motion blur trail
      ctx.fillStyle = 'rgba(226, 233, 240, 0.16)';
      ctx.beginPath();
      ctx.moveTo(k.length * 0.35, -14);
      ctx.lineTo(k.length, 0);
      ctx.lineTo(k.length * 0.35, 14);
      ctx.closePath();
      ctx.fill();

      // Handle
      ctx.fillStyle = PALETTE.knifeHandle;
      roundRect(ctx, 4, -5.5, 36, 11, 3);
      ctx.fill();
      ctx.fillStyle = PALETTE.gold;
      ctx.fillRect(14, -1.5, 3, 3);
      ctx.fillRect(26, -1.5, 3, 3);

      // Steel carving blade
      ctx.fillStyle = PALETTE.knifeSteel;
      ctx.beginPath();
      ctx.moveTo(40, -8);
      ctx.lineTo(k.length - 18, -7);
      ctx.quadraticCurveTo(k.length + 2, -2, k.length, 3);
      ctx.lineTo(40, 8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = PALETTE.knifeShade;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Gleaming edge
      ctx.strokeStyle = PALETTE.knifeEdge;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(42, 6.5);
      ctx.lineTo(k.length - 4, 2.5);
      ctx.stroke();

      ctx.restore();
    } else {
      if (k.x < camX - 70 || k.x > camX + WIDTH + 70) continue;
      if (k.state === 'up') continue;
      ctx.save();

      // Floor target telegraph & shadow
      const shadowScale = k.state === 'telegraph' ? 0.45 + k.progress * 0.55 : 1 - k.height * 0.4;
      ctx.fillStyle = k.state === 'stuck'
        ? 'rgba(255, 52, 40, 0.32)'
        : `rgba(25, 10, 6, ${0.25 + (1 - k.height) * 0.35})`;
      ctx.beginPath();
      ctx.ellipse(k.x, k.y, k.radius * shadowScale, k.radius * 0.65 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();

      if (k.state === 'telegraph') {
        const pulse = 0.5 + Math.sin(time * 24) * 0.5;
        ctx.strokeStyle = `rgba(255, 72, 40, ${0.45 + pulse * 0.5})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(k.x, k.y, k.radius * (1.2 - k.progress * 0.25), 0, Math.PI * 2);
        ctx.stroke();
        ctx.font = 'bold 16px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = PALETTE.redAlert;
        ctx.fillText('!', k.x, k.y);
      }

      if (k.state === 'drop' || k.state === 'stuck' || k.state === 'lift') {
        const dropY = k.y - k.height * 145;
        ctx.translate(k.x, dropY);
        // Vertical plunging blade
        ctx.fillStyle = PALETTE.knifeSteel;
        ctx.beginPath();
        ctx.moveTo(-7, -34);
        ctx.lineTo(7, -34);
        ctx.lineTo(5, -6);
        ctx.lineTo(0, 6);
        ctx.lineTo(-5, -6);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = PALETTE.knifeShade;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // Highlight edge
        ctx.strokeStyle = PALETTE.knifeEdge;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(4, -32);
        ctx.lineTo(0, 4);
        ctx.stroke();
        // Handle
        ctx.fillStyle = PALETTE.knifeHandle;
        roundRect(ctx, -6, -64, 12, 30, 3);
        ctx.fill();
        ctx.fillStyle = PALETTE.gold;
        ctx.fillRect(-1.5, -56, 3, 3);
        ctx.fillRect(-1.5, -45, 3, 3);

        if (k.state === 'stuck') {
          ctx.strokeStyle = 'rgba(255, 224, 140, 0.75)';
          ctx.lineWidth = 2;
          for (let s = 0; s < 5; s++) {
            const a = -Math.PI + (s / 4) * Math.PI;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 4 + 3);
            ctx.lineTo(Math.cos(a) * 18, Math.sin(a) * 9 + 3);
            ctx.stroke();
          }
        }
      }

      ctx.restore();
    }
  }
}

function drawParticlesAndPopups(ctx, world) {
  for (let i = 0; i < world.particles.length; i++) {
    const p = world.particles[i];
    const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    if (p.kind === 'feather') {
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'confetti') {
      ctx.fillRect(-p.size * 0.5, -p.size * 0.35, p.size, p.size * 0.7);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  for (let i = 0; i < world.popups.length; i++) {
    const pop = world.popups[i];
    const alpha = Math.max(0, Math.min(1, pop.life / pop.maxLife));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#1c0f08';
    ctx.strokeText(pop.text, pop.x, pop.y);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
    ctx.restore();
  }
}

function drawHud(ctx, world) {
  ctx.save();
  ctx.fillStyle = PALETTE.hudBg;
  ctx.fillRect(0, 0, WIDTH, HUD_HEIGHT);
  ctx.fillStyle = PALETTE.hudBorder;
  ctx.fillRect(0, HUD_HEIGHT - 2, WIDTH, 2);

  // Stage pill
  roundRect(ctx, 16, 10, 224, 36, 7);
  ctx.fillStyle = '#3a2112';
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillStyle = PALETTE.goldBright;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(world.stage.cfg.name.toUpperCase(), 28, 28);

  // Distance readout
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillStyle = PALETTE.creamMuted;
  ctx.fillText('DIST', 258, 28);
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillStyle = PALETTE.cream;
  ctx.fillText(`${world.distanceMeters}m`, 305, 28);

  // Lives hearts
  for (let i = 0; i < PLAYER.maxLives; i++) {
    drawHeart(ctx, 415 + i * 32, 30, 14, i < world.lives);
  }

  // Gobble Dash meter
  const barX = 535;
  const barY = 17;
  const barW = 240;
  const barH = 22;
  const pct = world.turkey.dashMeter / PLAYER.dashMax;
  const ready = world.turkey.dashMeter >= PLAYER.dashCost;
  const dashing = world.turkey.dashTimer > 0;

  ctx.font = 'bold 12px Georgia, serif';
  ctx.fillStyle = dashing ? PALETTE.goldBright : ready ? PALETTE.gold : PALETTE.creamMuted;
  ctx.fillText(dashing ? 'DASHING!' : ready ? 'GOBBLE DASH [SPACE]' : 'GOBBLE DASH (EAT CORN)', barX, 10);

  roundRect(ctx, barX, barY + 4, barW, barH, 6);
  ctx.fillStyle = '#140b06';
  ctx.fill();
  if (pct > 0.01) {
    const grad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    grad.addColorStop(0, PALETTE.orange);
    grad.addColorStop(1, dashing ? '#fff2a6' : PALETTE.goldBright);
    roundRect(ctx, barX + 2, barY + 6, Math.max(8, (barW - 4) * pct), barH - 4, 4);
    ctx.fillStyle = grad;
    ctx.fill();
  }
  // Dash cost threshold tick
  const tickX = barX + (PLAYER.dashCost / PLAYER.dashMax) * barW;
  ctx.strokeStyle = '#fff3d1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tickX, barY + 4);
  ctx.lineTo(tickX, barY + barH + 4);
  ctx.stroke();

  roundRect(ctx, barX, barY + 4, barW, barH, 6);
  ctx.strokeStyle = dashing ? PALETTE.goldBright : PALETTE.hudBorder;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Alarm / Spot indicator pill
  const alarmMap = {
    safe: { text: 'SAFE', bg: '#26441d', border: PALETTE.safeGreen, fg: '#b8f09c' },
    suspicious: { text: 'WATCHED?', bg: '#57360d', border: PALETTE.amberAlert, fg: '#ffe08a' },
    search: { text: 'SEARCHING', bg: '#61300e', border: PALETTE.orange, fg: '#ffcf96' },
    chase: { text: 'SPOTTED!', bg: '#6b1410', border: PALETTE.redAlert, fg: '#ffd0cc' },
  };
  const aInfo = alarmMap[world.alarmLevel] || alarmMap.safe;
  const alarmPulse = world.alarmLevel === 'chase' ? 0.78 + Math.sin(world.time * 16) * 0.22 : 1;
  ctx.save();
  ctx.globalAlpha = alarmPulse;
  roundRect(ctx, 815, 11, 145, 34, 7);
  ctx.fillStyle = aInfo.bg;
  ctx.fill();
  ctx.strokeStyle = aInfo.border;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = 'bold 14px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = aInfo.fg;
  ctx.fillText(aInfo.text, 887, 28);
  ctx.restore();

  // Score readout
  ctx.textAlign = 'right';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.fillStyle = PALETTE.creamMuted;
  ctx.fillText('SCORE', WIDTH - 115, 28);
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillStyle = PALETTE.goldBright;
  ctx.fillText(String(world.score).padStart(5, '0'), WIDTH - 20, 28);
  ctx.restore();
}

function drawButton(ctx, rect, label, primary = true) {
  ctx.save();
  roundRect(ctx, rect.x, rect.y + 4, rect.w, rect.h, 10);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fill();

  const grad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
  if (primary) {
    grad.addColorStop(0, '#f7c948');
    grad.addColorStop(1, '#cf6b1e');
  } else {
    grad.addColorStop(0, '#59331c');
    grad.addColorStop(1, '#3b2011');
  }
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = primary ? '#fff0b3' : PALETTE.hudBorder;
  ctx.stroke();

  ctx.font = 'bold 21px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = primary ? '#1c0e06' : PALETTE.cream;
  ctx.fillText(label, rect.x + rect.w * 0.5, rect.y + rect.h * 0.5 + 1);
  ctx.restore();
}

function drawTitleScreen(ctx, world) {
  // Warm autumn farmyard backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  bg.addColorStop(0, '#2c170b');
  bg.addColorStop(0.55, '#472512');
  bg.addColorStop(1, '#221208');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Subtle harvest radial glow
  const glow = ctx.createRadialGradient(WIDTH * 0.5, 220, 30, WIDTH * 0.5, 260, 520);
  glow.addColorStop(0, 'rgba(245, 178, 56, 0.25)');
  glow.addColorStop(1, 'rgba(245, 178, 56, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Drifting autumn leaves
  for (let i = 0; i < world.ambientLeaves.length; i++) {
    const lf = world.ambientLeaves[i];
    ctx.save();
    ctx.translate(lf.x, lf.y);
    ctx.rotate(lf.rot);
    ctx.fillStyle = lf.color;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.ellipse(0, 0, lf.size, lf.size * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Main wooden autumn plaque
  roundRect(ctx, 180, 62, WIDTH - 360, HEIGHT - 118, 18);
  ctx.fillStyle = 'rgba(34, 18, 10, 0.9)';
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = PALETTE.gold;
  ctx.stroke();

  roundRect(ctx, 192, 74, WIDTH - 384, HEIGHT - 142, 12);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(245, 190, 59, 0.35)';
  ctx.stroke();

  // Illustrated strutting hero turkey in upper plaque
  const strutX = WIDTH * 0.5 + Math.sin(world.titleTime * 1.4) * 36;
  drawTurkeySprite(ctx, strutX, 150, 0, world.titleTime * 9, { scale: 2.15, time: world.titleTime });

  // Title text
  ctx.textAlign = 'center';
  ctx.font = 'bold 70px Georgia, serif';
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#1b0c05';
  ctx.strokeText('GOBBLE DASH', WIDTH * 0.5, 265);
  const titleGrad = ctx.createLinearGradient(0, 210, 0, 275);
  titleGrad.addColorStop(0, '#fff0a8');
  titleGrad.addColorStop(0.55, '#f5b532');
  titleGrad.addColorStop(1, '#d95e1a');
  ctx.fillStyle = titleGrad;
  ctx.fillText('GOBBLE DASH', WIDTH * 0.5, 265);

  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillStyle = PALETTE.cream;
  ctx.fillText('Outrun Thanksgiving Dinner across the Farmyard, Barn & Kitchen!', WIDTH * 0.5, 308);

  // How to play cards
  const cards = [
    { head: 'RUN & DODGE', body: 'WASD / Arrows to sprint left-to-right through 3 stages.' },
    { head: 'GOBBLE DASH', body: 'Eat golden corn to charge, press SPACE for a burst + invulnerability.' },
    { head: 'HIDE IN HAY', body: 'Duck into hay bales to break farmer sightlines and slip away.' },
    { head: 'WATCH OUT!', body: 'Avoid yellow/red cones, blazing ovens & carving knives (3 lives).' },
  ];

  const cardW = 400;
  const cardH = 74;
  for (let i = 0; i < cards.length; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const cx = 225 + col * (cardW + 30);
    const cy = 345 + row * (cardH + 18);
    roundRect(ctx, cx, cy, cardW, cardH, 10);
    ctx.fillStyle = 'rgba(72, 40, 20, 0.72)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(214, 144, 58, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillStyle = PALETTE.goldBright;
    ctx.fillText(cards[i].head, cx + 16, cy + 25);
    ctx.font = '14px Georgia, serif';
    ctx.fillStyle = PALETTE.cream;
    ctx.fillText(cards[i].body, cx + 16, cy + 50);
  }

  drawButton(ctx, UI_BUTTONS.start, 'START ESCAPE  [ENTER]', true);

  ctx.textAlign = 'center';
  ctx.font = '14px Georgia, serif';
  ctx.fillStyle = PALETTE.creamMuted;
  ctx.fillText('P Pause  ·  R Restart  ·  M Mute Audio', WIDTH * 0.5, 628);
}

function drawPauseOverlay(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(16, 8, 4, 0.68)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  roundRect(ctx, WIDTH / 2 - 210, 225, 420, 275, 16);
  ctx.fillStyle = '#2a160c';
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = 'bold 42px Georgia, serif';
  ctx.fillStyle = PALETTE.goldBright;
  ctx.fillText('PAUSED', WIDTH * 0.5, 290);

  drawButton(ctx, UI_BUTTONS.resume, 'RESUME  [P]', true);
  drawButton(ctx, UI_BUTTONS.pauseRestart, 'RESTART  [R]', false);
  ctx.restore();
}

function drawEndScreen(ctx, world) {
  const escaped = world.state === 'escaped';

  ctx.save();
  ctx.fillStyle = escaped ? 'rgba(24, 34, 14, 0.76)' : 'rgba(38, 10, 8, 0.78)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Decorative confetti or drifting leaves
  for (let i = 0; i < world.ambientLeaves.length; i++) {
    const lf = world.ambientLeaves[i];
    ctx.save();
    ctx.translate(lf.x, lf.y);
    ctx.rotate(lf.rot);
    ctx.fillStyle = escaped ? (i % 2 === 0 ? PALETTE.goldBright : PALETTE.exitGlow) : lf.color;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, lf.size, lf.size * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  roundRect(ctx, 250, 96, WIDTH - 500, 530, 18);
  ctx.fillStyle = 'rgba(34, 18, 10, 0.94)';
  ctx.fill();
  ctx.strokeStyle = escaped ? PALETTE.exitGlow : PALETTE.redAlert;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Mascot sprite
  drawTurkeySprite(ctx, WIDTH * 0.5, 186, escaped ? -0.15 : 0.2, world.titleTime * (escaped ? 14 : 3), {
    scale: 2.25,
    dashing: escaped,
    dizzy: !escaped,
    time: world.titleTime,
  });

  ctx.textAlign = 'center';
  ctx.font = 'bold 62px Georgia, serif';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#140804';
  const headline = escaped ? 'ESCAPED!' : 'CAUGHT!';
  ctx.strokeText(headline, WIDTH * 0.5, 290);
  ctx.fillStyle = escaped ? PALETTE.goldBright : '#ff6b57';
  ctx.fillText(headline, WIDTH * 0.5, 290);

  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillStyle = PALETTE.cream;
  ctx.fillText(
    escaped
      ? 'Freedom! No roasted turkey on the Thanksgiving table tonight!'
      : `Nabbed in ${world.stage.cfg.name} — ruffle your feathers and dash again!`,
    WIDTH * 0.5,
    332,
  );

  // Stats grid
  const stats = [
    { label: 'FINAL SCORE', value: String(world.score) },
    { label: 'DISTANCE', value: `${world.distanceMeters}m` },
    { label: escaped ? 'LIVES LEFT' : 'STAGE REACHED', value: escaped ? `${world.lives} / ${PLAYER.maxLives}` : `${world.stageIndex + 1} / 3` },
  ];
  for (let i = 0; i < stats.length; i++) {
    const sx = 295 + i * 238;
    roundRect(ctx, sx, 368, 214, 108, 10);
    ctx.fillStyle = 'rgba(72, 40, 20, 0.78)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(214, 144, 58, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillStyle = PALETTE.creamMuted;
    ctx.fillText(stats[i].label, sx + 107, 402);
    ctx.font = 'bold 32px Georgia, serif';
    ctx.fillStyle = PALETTE.goldBright;
    ctx.fillText(stats[i].value, sx + 107, 444);
  }

  drawButton(ctx, UI_BUTTONS.restart, escaped ? 'PLAY AGAIN  [R / ENTER]' : 'TRY AGAIN  [R / ENTER]', true);

  ctx.font = '14px Georgia, serif';
  ctx.fillStyle = PALETTE.creamMuted;
  ctx.fillText('Press R or Enter (or click above) to start a fresh run', WIDTH * 0.5, 608);
  ctx.restore();
}

export function renderWorld(ctx, world) {
  ctx.clearRect(0, 0, WIDTH, HEIGHT);

  if (world.state === 'title') {
    drawTitleScreen(ctx, world);
    return;
  }

  const { stage, turkey } = world;
  let shakeX = 0;
  let shakeY = 0;
  if (world.shakeTimer > 0) {
    const amt = world.shakePower * (world.shakeTimer / 0.28);
    shakeX = Math.sin(world.time * 75) * amt;
    shakeY = Math.cos(world.time * 63) * amt;
  }

  ctx.save();
  ctx.translate(-Math.round(world.camX) + shakeX, shakeY);

  drawStageBackground(ctx, stage, world.camX, world.time);
  drawExitGate(ctx, stage, world.time);
  drawOvens(ctx, stage.ovens, world.camX, world.time);

  // Vision cones beneath characters & walls
  for (let i = 0; i < stage.farmers.length; i++) {
    const f = stage.farmers[i];
    if (f.x < world.camX - f.coneRange - 40 || f.x > world.camX + WIDTH + f.coneRange + 40) continue;
    drawVisionCone(ctx, f, stage.walls);
  }

  drawWalls(ctx, stage, world.camX);

  // Hay bales (base pass)
  for (let i = 0; i < stage.hayBales.length; i++) {
    const b = stage.hayBales[i];
    if (b.x + b.w < world.camX - 20 || b.x > world.camX + WIDTH + 20) continue;
    drawHayBale(ctx, b, false);
  }

  drawCorns(ctx, stage.corns, world.camX, world.time);

  // Dash afterimage trail
  for (let i = 0; i < turkey.trail.length; i++) {
    const tr = turkey.trail[i];
    drawTurkeySprite(ctx, tr.x, tr.y, tr.angle, turkey.walkPhase, {
      dashing: true,
      alpha: tr.alpha * 0.45,
      time: world.time,
    });
  }

  // Turkey player
  const blink = turkey.invulnTimer > 0 && turkey.dashTimer <= 0 && Math.floor(world.time * 16) % 2 === 0;
  drawTurkeySprite(ctx, turkey.x, turkey.y, turkey.angle, turkey.walkPhase, {
    dashing: turkey.dashTimer > 0,
    hidden: turkey.hidden,
    alpha: blink ? 0.45 : 1,
    time: world.time,
  });

  // If hidden inside a hay bale, layer translucent straw back over turkey
  if (turkey.hidden) {
    for (let i = 0; i < stage.hayBales.length; i++) {
      const b = stage.hayBales[i];
      if (turkey.x >= b.x && turkey.x <= b.x + b.w && turkey.y >= b.y && turkey.y <= b.y + b.h) {
        drawHayBale(ctx, b, true);
        break;
      }
    }
  }

  // Farmers
  for (let i = 0; i < stage.farmers.length; i++) {
    const f = stage.farmers[i];
    if (f.x < world.camX - 60 || f.x > world.camX + WIDTH + 60) continue;
    drawFarmer(ctx, f, world.time);
  }

  // Kitchen carving knives on top so blades read clearly
  drawKnives(ctx, stage.knives, world.camX, world.time);
  drawParticlesAndPopups(ctx, world);

  ctx.restore();

  // HUD bar
  drawHud(ctx, world);

  // Stage transition ribbon
  if (world.stageBannerTimer > 0 && world.state === 'playing') {
    const alpha = Math.min(1, world.stageBannerTimer * 1.4);
    ctx.save();
    ctx.globalAlpha = alpha;
    roundRect(ctx, WIDTH * 0.5 - 230, HUD_HEIGHT + 18, 460, 62, 12);
    ctx.fillStyle = 'rgba(34, 18, 10, 0.88)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = 'bold 24px Georgia, serif';
    ctx.fillStyle = PALETTE.goldBright;
    ctx.fillText(world.stageBannerText.toUpperCase(), WIDTH * 0.5, HUD_HEIGHT + 44);
    ctx.font = 'italic 14px Georgia, serif';
    ctx.fillStyle = PALETTE.cream;
    ctx.fillText(world.stage.cfg.subtitle, WIDTH * 0.5, HUD_HEIGHT + 66);
    ctx.restore();
  }

  if (world.state === 'paused') {
    drawPauseOverlay(ctx);
  } else if (world.state === 'caught' || world.state === 'escaped') {
    drawEndScreen(ctx, world);
  }
}
