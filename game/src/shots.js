// Screenshot staging: one job — put the live game into the four scenes
// the screenshots show, by playing the real simulation, never by faking
// pixels. `?shot=title|cruise|scan|complete` picks the scene.

import { surveyedCount, addLog, tryScan } from './world.js';

// Run the simulation forward a fixed number of steps without rendering.
function fastForward(step, seconds) {
  const n = Math.round(seconds * 60);
  for (let i = 0; i < n; i++) step(1 / 60);
}

function surveySite(world, step, id) {
  const site = world.sites.find((s) => s.id === id);
  if (!site || site.surveyed) return;
  // Park the ship at the site, run a real scan to completion.
  world.ship.x = site.x + site.r + 120;
  world.ship.y = site.y;
  world.ship.vx = 0;
  world.ship.vy = 0;
  tryScan(world);
  while (world.scan) step(1 / 60);
}

export function stageShot(world, step, shot) {
  world.status = 'playing';
  if (shot === 'title') {
    world.status = 'title';
    // Drift past Aurelia so the title sits over a living planet, not void.
    world.ship.x = 980;
    world.ship.y = 640;
    world.ship.angle = 0.15;
    world.ship.vx = 22;
    world.ship.vy = -5;
    return;
  }
  if (shot === 'cruise') {
    surveySite(world, step, 'aurelia');
    surveySite(world, step, 'thalassa');
    surveySite(world, step, 'glaciem');
    world.ore = 14;
    // Fly toward Cinder with the log full and the map behind us.
    world.ship.x = 3100;
    world.ship.y = 1750;
    world.ship.vx = 110;
    world.ship.vy = 60;
    world.ship.angle = 0.5;
    world.ship.thrusting = true;
    world.nav = { x: 3550, y: 2350 };
    fastForward(step, 1.2);
    return;
  }
  if (shot === 'scan') {
    surveySite(world, step, 'aurelia');
    surveySite(world, step, 'thalassa');
    world.ore = 9;
    // Park by Cinder with the scanner idle: the driver starts the scan
    // itself just before the screenshot, so the sweep is caught mid-arc.
    const site = world.sites.find((s) => s.id === 'cinder');
    world.ship.x = site.x + site.r + 150;
    world.ship.y = site.y - 40;
    world.ship.vx = 0;
    world.ship.vy = 0;
    world.ship.angle = Math.PI;
    return;
  }
  if (shot === 'complete') {
    for (const s of world.sites) surveySite(world, step, s.id);
    world.ore = 23;
    world.ship.x = world.home.x + 40;
    world.ship.y = world.home.y + world.home.r + 130;
    world.ship.vx = 0;
    world.ship.vy = 0;
    fastForward(step, 1.0);
    return;
  }
  // Unknown shot: just play from the start.
}
