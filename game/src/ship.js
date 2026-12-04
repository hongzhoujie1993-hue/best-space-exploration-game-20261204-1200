// Ship flight: one job — turn thrust and steering into velocity.
// Manual keys win over the autopilot; the autopilot only flies when the
// pilot's hands are off the controls.

import { SHIP } from './config.js';
import { distToHome } from './world.js';

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// `keys` is the input state ({thrust, left, right, brake} booleans).
// `world` is read for fuel and the nav target.
export function stepShip(world, keys, dt) {
  const s = world.ship;
  const manual = keys.thrust || keys.left || keys.right || keys.brake;
  if (manual) world.nav = null;
  s.thrusting = false;

  if (keys.left) s.angle -= SHIP.turnSpeed * dt;
  if (keys.right) s.angle += SHIP.turnSpeed * dt;

  if (keys.thrust && world.fuel > 0) {
    s.vx += Math.cos(s.angle) * SHIP.thrust * dt;
    s.vy += Math.sin(s.angle) * SHIP.thrust * dt;
    world.fuel = Math.max(0, world.fuel - SHIP.thrustFuel * dt);
    s.thrusting = true;
  }
  if (keys.brake) {
    s.vx -= s.vx * SHIP.brake * dt / 100;
    s.vy -= s.vy * SHIP.brake * dt / 100;
    if (Math.hypot(s.vx, s.vy) < 4) { s.vx = 0; s.vy = 0; }
  }

  // Autopilot: turn toward the target, thrust when roughly aligned, stop
  // when close. It never fires while the tank is empty.
  if (!manual && world.nav && world.fuel > 0) {
    const dx = world.nav.x - s.x, dy = world.nav.y - s.y;
    const dist = Math.hypot(dx, dy);
    const want = Math.atan2(dy, dx);
    const diff = angleDiff(want, s.angle);
    const turn = Math.max(-SHIP.turnSpeed * dt, Math.min(SHIP.turnSpeed * dt, diff));
    s.angle += turn;
    if (dist < 26) {
      world.nav = null;
      s.vx *= 0.4; s.vy *= 0.4;
    } else if (Math.abs(diff) < 0.5) {
      const power = dist < 200 ? 0.45 : 1;
      s.vx += Math.cos(s.angle) * SHIP.thrust * power * dt;
      s.vy += Math.sin(s.angle) * SHIP.thrust * power * dt;
      world.fuel = Math.max(0, world.fuel - SHIP.thrustFuel * power * dt);
      s.thrusting = true;
    }
  }

  // Drag and the speed cap.
  const keep = Math.exp(-SHIP.drag * dt);
  s.vx *= keep;
  s.vy *= keep;
  const speed = Math.hypot(s.vx, s.vy);
  if (speed > SHIP.maxSpeed) {
    s.vx = (s.vx / speed) * SHIP.maxSpeed;
    s.vy = (s.vy / speed) * SHIP.maxSpeed;
  }
}

// Where the ship is heading, for the nav marker and the range readout.
export function navInfo(world) {
  if (!world.nav) return null;
  return { x: world.nav.x, y: world.nav.y, dist: Math.hypot(world.nav.x - world.ship.x, world.nav.y - world.ship.y) };
}

export function fuelLow(world) {
  return world.fuel < 25 && distToHome(world) > 300;
}
