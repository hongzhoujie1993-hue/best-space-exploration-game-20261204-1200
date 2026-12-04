// The world: one job — build the map from a seed and step the simulation.
// It owns sites, asteroids, the ship's resources, the discovery log and the
// win/lose rules. It never touches the DOM or the canvas.

import {
  WORLD_W, WORLD_H, SHIP, LASER, SCAN_TIME, SCAN_RANGE, DOCK_RANGE,
  REFUEL_RATE, ASTEROID_COUNT, COLLISION_DAMAGE, INVULN_TIME, SITES, HOME,
} from './config.js';
import { mulberry32, range } from './random.js';

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const sites = SITES.map((s) => ({
    ...s, surveyed: false, scanT: 0, pulse: rng() * Math.PI * 2,
  }));
  const asteroids = [];
  for (let i = 0; i < ASTEROID_COUNT; i++) {
    // Keep the lanes near home and near each site clear so the first
    // minutes are flying, not dodging.
    let x, y, clear = false, tries = 0;
    while (!clear && tries < 40) {
      x = range(rng, 120, WORLD_W - 120);
      y = range(rng, 120, WORLD_H - 120);
      clear = Math.hypot(x - HOME.x, y - HOME.y) > 420 &&
        sites.every((s) => Math.hypot(x - s.x, y - s.y) > s.r + 220);
      tries++;
    }
    const angle = rng() * Math.PI * 2;
    const speed = range(rng, 4, 18);
    asteroids.push({
      x, y, r: range(rng, 10, 30), rot: rng() * Math.PI * 2,
      vr: range(rng, -0.4, 0.4), vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed, ore: rng() < 0.3 ? 2 : 1,
      fuelCell: rng() < 0.18, mined: false, wobble: rng() * Math.PI * 2,
    });
  }
  // Background stars, placed once per seed.
  const stars = [];
  for (let i = 0; i < 340; i++) {
    stars.push({
      x: rng() * WORLD_W, y: rng() * WORLD_H,
      r: range(rng, 0.5, 1.9), tw: rng() * Math.PI * 2,
      warm: rng() < 0.25,
    });
  }
  return {
    seed, time: 0, status: 'title',
    fuel: SHIP.fuel, hull: SHIP.hull, ore: 0, points: 0,
    sites, home: { ...HOME }, asteroids, stars,
    ship: {
      x: HOME.x, y: HOME.y + HOME.r + 90, vx: 0, vy: 0,
      angle: -Math.PI / 2, thrusting: false, invuln: 0,
    },
    nav: null, // {x, y} autopilot target, or null
    scan: null, // {site, t} while a scan runs
    bullets: [], particles: [], toasts: [],
    log: [], // {t, text} discoveries, newest last
    stats: { shots: 0, mined: 0, scanned: 0, hits: 0 },
    laserCooldown: 0, dockedNote: false, won: false,
    score: 0,
  };
}

export function surveyedCount(world) {
  return world.sites.filter((s) => s.surveyed).length;
}

export function nearestSite(world, x, y) {
  let best = null, bestD = Infinity;
  for (const s of world.sites) {
    const d = Math.hypot(x - s.x, y - s.y) - s.r;
    if (d < bestD) { bestD = d; best = s; }
  }
  return { site: best, dist: bestD };
}

export function distToHome(world) {
  return Math.hypot(world.ship.x - world.home.x, world.ship.y - world.home.y) - world.home.r;
}

export function addLog(world, text) {
  world.log.push({ t: world.time, text });
  if (world.log.length > 24) world.log.shift();
}

export function addToast(world, text, kind = 'info') {
  world.toasts.push({ text, kind, t: 0, life: 3.2 });
}

function burst(world, x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    world.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.5 + Math.random() * 0.6, max: 1.1, color,
      size: 1.5 + Math.random() * 2.5,
    });
  }
}

// Fire the mining laser toward a world point. Returns true when a bolt left.
export function fireLaser(world, tx, ty) {
  if (world.laserCooldown > 0 || world.status !== 'playing') return false;
  const s = world.ship;
  const dx = tx - s.x, dy = ty - s.y;
  const d = Math.hypot(dx, dy) || 1;
  world.bullets.push({
    x: s.x + (dx / d) * 22, y: s.y + (dy / d) * 22,
    vx: (dx / d) * LASER.speed, vy: (dy / d) * LASER.speed, life: LASER.life,
  });
  world.laserCooldown = LASER.cooldown;
  world.stats.shots++;
  return true;
}

// Begin a scan of the nearest unsurveyed site, when in range.
export function tryScan(world) {
  if (world.status !== 'playing' || world.scan) return false;
  const { site, dist } = nearestSite(world, world.ship.x, world.ship.y);
  if (!site || site.surveyed || dist > SCAN_RANGE) return false;
  if (world.fuel < SHIP.scanFuel) {
    addToast(world, 'Not enough fuel to run the scanner.', 'warn');
    return false;
  }
  world.scan = { site, t: 0 };
  return true;
}

function finishScan(world) {
  const { site } = world.scan;
  world.scan = null;
  site.surveyed = true;
  world.fuel = Math.max(0, world.fuel - SHIP.scanFuel);
  world.points += site.points;
  world.stats.scanned++;
  const bonus = site.id === 'hollow' || site.id === 'veil' ? 3 : 0;
  if (bonus > 0) world.ore += bonus;
  addLog(world, `${site.name} surveyed — ${site.blurb}`);
  addToast(world, `${site.name} surveyed  +${site.points} pts${bonus ? `  +${bonus} ore` : ''}`, 'good');
  if (surveyedCount(world) === world.sites.length) {
    addToast(world, 'All sites surveyed — return to Meridian Gate!', 'good');
    addLog(world, 'Survey complete. All seven sites charted. Return home to file the survey.');
  }
}

// One fixed simulation step (dt seconds). `events` collects sounds for audio.js.
export function stepWorld(world, dt, events) {
  if (world.status !== 'playing') return;
  world.time += dt;
  const s = world.ship;
  if (world.laserCooldown > 0) world.laserCooldown -= dt;
  if (s.invuln > 0) s.invuln -= dt;

  // Ship motion is stepped by ship.js through stepShip; here we integrate
  // position from velocity so both manual and autopilot flight share it.
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.x = Math.max(30, Math.min(WORLD_W - 30, s.x));
  s.y = Math.max(30, Math.min(WORLD_H - 30, s.y));
  if (s.x === 30 || s.x === WORLD_W - 30) s.vx *= -0.4;
  if (s.y === 30 || s.y === WORLD_H - 30) s.vy *= -0.4;

  // Asteroids drift and tumble.
  for (const a of world.asteroids) {
    if (a.mined) continue;
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.vr * dt;
    if (a.x < 20 || a.x > WORLD_W - 20) a.vx *= -1;
    if (a.y < 20 || a.y > WORLD_H - 20) a.vy *= -1;
  }

  // Laser bolts.
  for (const b of world.bullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
  }
  world.bullets = world.bullets.filter((b) => b.life > 0);

  // Bolts vs asteroids.
  for (const b of world.bullets) {
    for (const a of world.asteroids) {
      if (a.mined) continue;
      if (Math.hypot(b.x - a.x, b.y - a.y) < a.r + 4) {
        a.mined = true;
        b.life = 0;
        world.ore += a.ore;
        world.stats.mined++;
        burst(world, a.x, a.y, '#c9a06a', 14, 130);
        events.push('mine');
        if (a.fuelCell) {
          world.fuel = Math.min(100, world.fuel + 12);
          addToast(world, 'Fuel cell recovered  +12 fuel', 'good');
        }
        break;
      }
    }
  }

  // Ship vs asteroids: a hit costs hull and shatters the rock.
  if (s.invuln <= 0) {
    for (const a of world.asteroids) {
      if (a.mined) continue;
      if (Math.hypot(s.x - a.x, s.y - a.y) < a.r + SHIP.radius - 2) {
        a.mined = true;
        world.hull -= COLLISION_DAMAGE;
        world.stats.hits++;
        s.invuln = INVULN_TIME;
        const d = Math.hypot(s.vx, s.vy) || 1;
        s.vx = (-s.vx / d) * 120;
        s.vy = (-s.vy / d) * 120;
        burst(world, s.x, s.y, '#ff6b5e', 18, 170);
        events.push('hit');
        addToast(world, `Hull hit! −${COLLISION_DAMAGE} hull`, 'warn');
        if (world.hull <= 0) {
          world.hull = 0;
          endGame(world, false);
          return;
        }
        break;
      }
    }
  }

  // Ship vs planets and the station: a soft bounce, no damage.
  const bodies = [...world.sites, world.home];
  for (const b of bodies) {
    const d = Math.hypot(s.x - b.x, s.y - b.y);
    const min = b.r + SHIP.radius;
    if (d < min && d > 0.01) {
      const nx = (s.x - b.x) / d, ny = (s.y - b.y) / d;
      s.x = b.x + nx * min;
      s.y = b.y + ny * min;
      const into = s.vx * nx + s.vy * ny;
      if (into < 0) { s.vx -= 1.6 * into * nx; s.vy -= 1.6 * into * ny; }
    }
  }

  // Docking at Meridian Gate refuels the ship.
  if (distToHome(world) < DOCK_RANGE) {
    if (world.fuel < 100) {
      world.fuel = Math.min(100, world.fuel + REFUEL_RATE * dt);
      if (!world.dockedNote) {
        world.dockedNote = true;
        addToast(world, 'Docked at Meridian Gate — refuelling…', 'info');
      }
    }
    if (world.fuel >= 100 && world.dockedNote) world.dockedNote = false;
  } else if (world.dockedNote) {
    world.dockedNote = false;
  }

  // Scanning: hold position in range until the sweep finishes.
  if (world.scan) {
    const { site } = world.scan;
    const d = Math.hypot(s.x - site.x, s.y - site.y) - site.r;
    if (d > SCAN_RANGE + 40) {
      world.scan = null;
      addToast(world, 'Scan lost — moved out of range.', 'warn');
    } else {
      world.scan.t += dt;
      if (Math.random() < dt * 6) {
        world.particles.push({
          x: site.x + (Math.random() - 0.5) * site.r * 1.6,
          y: site.y + (Math.random() - 0.5) * site.r * 1.6,
          vx: 0, vy: -14, life: 0.7, max: 0.7, color: '#6ee7ff', size: 2,
        });
      }
      if (world.scan.t >= SCAN_TIME) finishScan(world);
    }
  }

  // Thrust exhaust.
  if (s.thrusting && Math.random() < dt * 40) {
    world.particles.push({
      x: s.x - Math.cos(s.angle) * 18, y: s.y - Math.sin(s.angle) * 18,
      vx: -Math.cos(s.angle) * 60 + (Math.random() - 0.5) * 30,
      vy: -Math.sin(s.angle) * 60 + (Math.random() - 0.5) * 30,
      life: 0.35, max: 0.35, color: Math.random() < 0.5 ? '#ffb347' : '#6ee7ff',
      size: 2 + Math.random() * 2,
    });
  }

  // Particles age out.
  for (const p of world.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const t of world.toasts) t.t += dt;
  world.toasts = world.toasts.filter((t) => t.t < t.life);

  // Out of fuel while adrift: the survey ends here.
  if (world.fuel <= 0 && Math.hypot(s.vx, s.vy) < 8 && distToHome(world) > DOCK_RANGE) {
    endGame(world, false, 'Out of fuel, adrift in the Reach.');
    return;
  }

  // Victory: every site surveyed and back home.
  if (surveyedCount(world) === world.sites.length && distToHome(world) < DOCK_RANGE) {
    endGame(world, true);
  }
}

function endGame(world, won, reason = '') {
  world.status = won ? 'win' : 'over';
  world.won = won;
  const timeBonus = won ? Math.max(0, 1800 - Math.floor(world.time)) : 0;
  world.score = world.points + world.ore * 10 + timeBonus;
  if (won) {
    addLog(world, `Survey filed at Meridian Gate. Final score ${world.score}.`);
  } else {
    addLog(world, reason || 'The Kestrel was lost. The Reach keeps its secrets.');
  }
}

export function resetWorld(world, seed) {
  const fresh = createWorld(seed);
  Object.keys(fresh).forEach((k) => { world[k] = fresh[k]; });
  world.status = 'playing';
}
