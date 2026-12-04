// Starlight Prospector — tuning, palette and the survey map's fixed data.
// One job: every number and name the rest of the game reads, in one place.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 4200;
export const WORLD_H = 3000;

// Ship handling.
export const SHIP = {
  radius: 14,
  turnSpeed: 3.4, // radians per second
  thrust: 260, // px per second squared
  brake: 200,
  maxSpeed: 340,
  drag: 0.25, // velocity kept per second is exp(-drag * dt)
  thrustFuel: 2.4, // fuel per second of thrust
  scanFuel: 3, // fuel spent when a scan completes
  hull: 100,
  fuel: 100,
};

// Mining laser.
export const LASER = {
  speed: 620,
  life: 0.9,
  cooldown: 0.22,
  range: 520,
};

export const SCAN_TIME = 2.5; // seconds a scan takes once started
export const SCAN_RANGE = 260; // px from a site's edge
export const DOCK_RANGE = 300; // px from Meridian Gate to refuel
export const REFUEL_RATE = 30; // fuel per second while docked
export const ASTEROID_COUNT = 46;
export const COLLISION_DAMAGE = 12;
export const INVULN_TIME = 1.2; // seconds of grace after a hit

// The seven survey targets. Meridian Gate is home, not a target.
export const SITES = [
  {
    id: 'aurelia', name: 'AURELIA', kind: 'Desert world',
    x: 640, y: 560, r: 96, color: '#e8a34c', dark: '#8a5a22',
    points: 120,
    blurb: 'Ember dunes ripple for a thousand kilometres. Old riverbeds, no water — but the sand hides veins of sunstone ore.',
  },
  {
    id: 'thalassa', name: 'THALASSA', kind: 'Ocean world',
    x: 3450, y: 620, r: 110, color: '#3f8fd2', dark: '#1d4e79',
    points: 120,
    blurb: 'One unbroken ocean. Bioluminescent blooms drift in the shallows, and something vast keeps circling below.',
  },
  {
    id: 'cinder', name: 'CINDER', kind: 'Volcanic world',
    x: 3550, y: 2350, r: 88, color: '#d84a2e', dark: '#6e1f10',
    points: 140,
    blurb: 'Rivers of lava draw glowing maps across the night side. The crust sings — seismic, restless, rich.',
  },
  {
    id: 'verdant', name: 'VERDANT', kind: 'Jungle world',
    x: 700, y: 2400, r: 104, color: '#4caf6d', dark: '#1f5c36',
    points: 140,
    blurb: 'A single green canopy from orbit, broken only by silver rivers. Spore clouds rise like slow weather.',
  },
  {
    id: 'glaciem', name: 'GLACIEM', kind: 'Ice world',
    x: 2100, y: 420, r: 82, color: '#bfe3f2', dark: '#5d8ba3',
    points: 120,
    blurb: 'Glaciers the colour of old glass. Under the ice, radar finds warm water — and the geometry of something built.',
  },
  {
    id: 'hollow', name: 'THE HOLLOW', kind: 'Derelict station',
    x: 2100, y: 2580, r: 60, color: '#9aa7b5', dark: '#4a545f',
    points: 180,
    blurb: 'A station no chart admits. Dark for forty years, its docking lights still blink in a pattern nobody sent.',
  },
  {
    id: 'veil', name: 'VEIL NEBULA', kind: 'Anomaly',
    x: 1150, y: 1480, r: 130, color: '#b678e0', dark: '#5e2f86',
    points: 200,
    blurb: 'A cloud that bends starlight into rings. Probes sent inside come back older than they left.',
  },
];

export const HOME = {
  id: 'meridian', name: 'MERIDIAN GATE', kind: 'Home station',
  x: 2100, y: 1500, r: 70, color: '#ffd76a', dark: '#8a6d1f',
};

export const PALETTE = {
  space: '#070a18',
  hudPanel: 'rgba(8, 14, 30, 0.82)',
  hudBorder: 'rgba(120, 170, 255, 0.35)',
  text: '#dfe9ff',
  dim: '#8fa3c8',
  accent: '#ffd76a',
  fuel: '#ffb347',
  hull: '#5fd68a',
  ore: '#e8b4ff',
  danger: '#ff6b5e',
  scan: '#6ee7ff',
};
