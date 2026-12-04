// Rendering: one job — paint the world on the canvas each frame.
// All art is drawn shapes; there are no image or sound assets.

import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, SHIP, SCAN_TIME, SCAN_RANGE, PALETTE } from './config.js';
import { surveyedCount, nearestSite, distToHome } from './world.js';
import { navInfo } from './ship.js';

function planetTexture(ctx, site, t) {
  const { x, y, r, color, dark } = site;
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(0.75, color);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  // Surface bands, clipped to the disc.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = dark;
  const bands = site.id === 'veil' ? 0 : 3;
  for (let i = 0; i < bands; i++) {
    const by = y - r * 0.5 + i * r * 0.45 + Math.sin(t * 0.3 + i * 2.1) * 4;
    ctx.beginPath();
    ctx.ellipse(x, by, r * 1.05, r * 0.16, 0.12 * (i - 1), 0, Math.PI * 2);
    ctx.fill();
  }
  if (site.id === 'cinder') {
    // Lava cracks.
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = '#ffb347';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const a0 = t * 0.15 + i * 1.7;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a0) * r * 0.2, y + Math.sin(a0) * r * 0.2);
      ctx.lineTo(x + Math.cos(a0 + 0.9) * r * 0.75, y + Math.sin(a0 + 0.9) * r * 0.75);
      ctx.stroke();
    }
  }
  if (site.id === 'glaciem') {
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(x - r * 0.7, y - r * 0.3 + i * r * 0.3);
      ctx.lineTo(x + r * 0.7, y - r * 0.45 + i * r * 0.3);
      ctx.stroke();
    }
  }
  if (site.id === 'veil') {
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = '#e8b4ff';
    ctx.lineWidth = 2;
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.arc(x, y, r * i * 0.32, t * 0.2 + i, t * 0.2 + i + Math.PI * 1.2);
      ctx.stroke();
    }
  }
  ctx.restore();
  // Thin atmosphere rim.
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r + 1.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawStation(ctx, home, t) {
  const { x, y, r } = home;
  ctx.save();
  ctx.translate(x, y);
  // Docking ring, slowly turning.
  ctx.rotate(t * 0.15);
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#3a3f52';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#c8d2e8';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
  // Blinking beacon.
  const blink = (Math.sin(t * 3) + 1) / 2;
  ctx.fillStyle = `rgba(255, 215, 106, ${0.4 + blink * 0.6})`;
  ctx.beginPath();
  ctx.arc(x, y - r - 12, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawAsteroid(ctx, a) {
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(a.rot);
  ctx.fillStyle = '#8d7d68';
  ctx.strokeStyle = '#5d5346';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const n = 9;
  for (let i = 0; i <= n; i++) {
    const ang = (i / n) * Math.PI * 2;
    const rr = a.r * (0.78 + 0.22 * Math.sin(a.wobble + i * 2.3));
    if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
    else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.arc(-a.r * 0.25, -a.r * 0.2, a.r * 0.3, 0, Math.PI * 2);
  ctx.fill();
  if (a.fuelCell) {
    ctx.fillStyle = '#6ee7ff';
    ctx.beginPath();
    ctx.arc(a.r * 0.3, a.r * 0.25, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawShip(ctx, ship, t) {
  const s = ship;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  if (s.invuln > 0 && Math.floor(t * 12) % 2 === 0) ctx.globalAlpha = 0.35;
  // Engine flame.
  if (s.thrusting) {
    const fl = 16 + Math.random() * 10;
    const g = ctx.createLinearGradient(-14, 0, -14 - fl, 0);
    g.addColorStop(0, '#ffd76a');
    g.addColorStop(1, 'rgba(255, 107, 94, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-14 - fl, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a dart the eye knows at a glance.
  ctx.fillStyle = '#e8eefc';
  ctx.strokeStyle = '#5f7bb0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, -10);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#6ee7ff';
  ctx.beginPath();
  ctx.arc(4, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function label(ctx, text, x, y, color, size = 13, weight = '600') {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(4, 8, 18, 0.75)';
  const w = ctx.measureText(text).width;
  ctx.fillRect(x - w / 2 - 6, y - size - 2, w + 12, size + 8);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function drawWorld(ctx, world) {
  const t = world.time;
  const s = world.ship;
  // Camera: follow the ship, clamped to the map.
  const camX = Math.max(VIEW_W / 2, Math.min(WORLD_W - VIEW_W / 2, s.x));
  const camY = Math.max(VIEW_H / 2, Math.min(WORLD_H - VIEW_H / 2, s.y));
  const ox = camX - VIEW_W / 2, oy = camY - VIEW_H / 2;

  ctx.fillStyle = PALETTE.space;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.save();
  ctx.translate(-ox, -oy);

  // Stars with a little parallax shimmer.
  for (const st of world.stars) {
    const a = 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(t * 1.5 + st.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = st.warm ? '#ffe9c4' : '#cfe0ff';
    ctx.beginPath();
    ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Soft nebula wash behind the Veil.
  const veil = world.sites.find((x) => x.id === 'veil');
  if (veil) {
    const g = ctx.createRadialGradient(veil.x, veil.y, 10, veil.x, veil.y, 420);
    g.addColorStop(0, 'rgba(182, 120, 224, 0.16)');
    g.addColorStop(1, 'rgba(182, 120, 224, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(veil.x - 420, veil.y - 420, 840, 840);
  }

  // Map border.
  ctx.strokeStyle = 'rgba(120, 170, 255, 0.18)';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, WORLD_W - 40, WORLD_H - 40);

  // Home station, then the survey sites.
  drawStation(ctx, world.home, t);
  for (const site of world.sites) {
    planetTexture(ctx, site, t);
    // Surveyed sites get a gold tick ring; unsurveyed a faint scan ring.
    ctx.beginPath();
    ctx.arc(site.x, site.y, site.r + 10, 0, Math.PI * 2);
    ctx.strokeStyle = site.surveyed ? 'rgba(255, 215, 106, 0.85)' : 'rgba(110, 231, 255, 0.25)';
    ctx.lineWidth = site.surveyed ? 2.5 : 1.5;
    ctx.setLineDash(site.surveyed ? [] : [6, 8]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  for (const a of world.asteroids) if (!a.mined) drawAsteroid(ctx, a);

  // Laser bolts.
  ctx.fillStyle = '#6ee7ff';
  for (const b of world.bullets) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Particles.
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Autopilot line and target.
  const nav = navInfo(world);
  if (nav) {
    ctx.strokeStyle = 'rgba(110, 231, 255, 0.5)';
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(nav.x, nav.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#6ee7ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(nav.x, nav.y, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(nav.x - 15, nav.y);
    ctx.lineTo(nav.x + 15, nav.y);
    ctx.moveTo(nav.x, nav.y - 15);
    ctx.lineTo(nav.x, nav.y + 15);
    ctx.stroke();
  }

  // Active scan: a sweeping ring around the site.
  if (world.scan) {
    const { site } = world.scan;
    const frac = world.scan.t / SCAN_TIME;
    ctx.strokeStyle = '#6ee7ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(site.x, site.y, site.r + 22, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#6ee7ff';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`SCANNING ${Math.floor(frac * 100)}%`, site.x, site.y - site.r - 30);
  }

  drawShip(ctx, s, t);

  // Labels, drawn last so they sit above the art.
  label(ctx, world.home.name, world.home.x, world.home.y - world.home.r - 18, '#ffd76a', 13);
  for (const site of world.sites) {
    const mark = site.surveyed ? ' ✓' : '';
    label(ctx, site.name + mark, site.x, site.y - site.r - 18,
      site.surveyed ? '#ffd76a' : '#dfe9ff', 13);
    label(ctx, site.kind, site.x, site.y + site.r + 22, PALETTE.dim, 11, '400');
  }

  // Scan prompt when parked by an unsurveyed site.
  const { site, dist } = nearestSite(world, s.x, s.y);
  if (world.status === 'playing' && site && !site.surveyed && dist <= SCAN_RANGE && !world.scan) {
    label(ctx, `Press E to scan ${site.name}`, s.x, s.y - 46, '#6ee7ff', 13);
  }

  ctx.restore();

  // Off-screen pointers toward the nearest unsurveyed site and home.
  if (world.status === 'playing') {
    drawEdgePointer(ctx, world, site && !site.surveyed ? site : null);
  }

  return { camX, camY };
}

function drawEdgePointer(ctx, world, target) {
  const s = world.ship;
  const goals = [];
  if (target) goals.push({ x: target.x, y: target.y, color: '#6ee7ff', text: target.name });
  if (distToHome(world) > 500) {
    goals.push({ x: world.home.x, y: world.home.y, color: '#ffd76a', text: 'MERIDIAN GATE' });
  }
  for (const g of goals) {
    const dx = g.x - s.x, dy = g.y - s.y;
    const dist = Math.hypot(dx, dy);
    if (dist < VIEW_W * 0.75) continue;
    const ang = Math.atan2(dy, dx);
    const px = VIEW_W / 2 + Math.cos(ang) * (VIEW_W / 2 - 40);
    const py = VIEW_H / 2 + Math.sin(ang) * (VIEW_H / 2 - 40);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(ang);
    ctx.fillStyle = g.color;
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-8, -8);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = g.color;
    ctx.fillText(`${g.text} ${Math.round(dist)}m`, px, py + 26);
  }
}

// The minimap in the HUD corner: the whole Reach at a glance.
export function drawMinimap(ctx, world, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 14, 30, 0.85)';
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.fill();
  ctx.stroke();
  const sx = w / WORLD_W, sy = h / WORLD_H;
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(x + world.home.x * sx, y + world.home.y * sy, 3, 0, Math.PI * 2);
  ctx.fill();
  for (const site of world.sites) {
    ctx.fillStyle = site.surveyed ? '#ffd76a' : site.color;
    ctx.beginPath();
    ctx.arc(x + site.x * sx, y + site.y * sy, site.surveyed ? 3.5 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + world.ship.x * sx, y + world.ship.y * sy, 3, 0, Math.PI * 2);
  ctx.fill();
  // Viewport rectangle.
  ctx.strokeStyle = 'rgba(223, 233, 255, 0.5)';
  ctx.strokeRect(x + (world.ship.x - VIEW_W / 2) * sx, y + (world.ship.y - VIEW_H / 2) * sy,
    VIEW_W * sx, VIEW_H * sy);
  ctx.restore();
}
