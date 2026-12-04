// sector.js — the chart itself: nine worlds, one station, one radiation
// band, and a field of drifting rocks, all placed by hand in a 5600 x 3800
// sector. Eight worlds are on the chart from the start; the ninth, Nulle,
// is hidden until the beacon on Thale is found. Every world carries one
// scripted discovery that changes how the rest of the run plays.

import { mulberry32, range } from './prng.js';

export const SECTOR_W = 5600;
export const SECTOR_H = 3800;
export const STORM_SECONDS = 600;

// The Scar: a vertical band of radiation. Crossing it drains the hull
// unless the storm charts from Vigil are aboard.
export const SCAR = { x0: 3560, x1: 3980 };

const WORLD_DEFS = [
  { id: 'vessik', name: 'Vessik Prime', kind: 'rock', x: 1520, y: 880, r: 62,
    colors: ['#e8b06a', '#9c6428'], discovery: 'cache',
    blurb: 'A sun-baked rock with a prospector\'s marker on it.' },
  { id: 'thale', name: 'Thale', kind: 'ocean', x: 2380, y: 1480, r: 74,
    colors: ['#57d7c8', '#1c6f77'], discovery: 'beacon',
    blurb: 'Warm seas under a slow green aurora.' },
  { id: 'gasp', name: 'The Gasp', kind: 'giant', x: 3260, y: 760, r: 128,
    colors: ['#c9a7ff', '#5f3f9e'], discovery: 'skimmers',
    blurb: 'A banded giant. Its upper clouds are almost fuel.' },
  { id: 'khavra', name: 'Khavra', kind: 'forge', x: 2920, y: 2560, r: 66,
    colors: ['#ff9a5c', '#8f3418'], discovery: 'forge',
    blurb: 'Volcanic plains veined with hull-grade metal.' },
  { id: 'sennow', name: 'Sennow', kind: 'verdant', x: 1720, y: 2980, r: 58,
    colors: ['#8fe388', '#2f7a3c'], discovery: 'spores',
    blurb: 'A greenhouse world breathing out repair spores.' },
  { id: 'vigil', name: 'Vigil', kind: 'ice', x: 3120, y: 3320, r: 56,
    colors: ['#eaf6ff', '#7fa8c9'], discovery: 'charts',
    blurb: 'An ice moon that watches the Scar, and has mapped it.' },
  { id: 'ilvar', name: 'Ilvar Deep', kind: 'abyss', x: 4280, y: 1640, r: 70,
    colors: ['#5c7dff', '#1c2a6e'], discovery: 'vault',
    blurb: 'A drowned archive world beyond the Scar.' },
  { id: 'pythia', name: 'Pythia', kind: 'ice', x: 4780, y: 2920, r: 60,
    colors: ['#fdfdff', '#93a7bd'], discovery: 'probe',
    blurb: 'Something old is buried in this ice, still transmitting.' },
  { id: 'nulle', name: 'Nulle', kind: 'stormheart', x: 5080, y: 620, r: 54,
    colors: ['#ffd76a', '#a03d5c'], discovery: 'stormheart', hidden: true,
    blurb: 'No chart carries it. The beacon insists it is there.' },
];

export const DISCOVERY_TEXT = {
  cache:      { title: 'Prospector\'s Cache', body: '+40 fuel siphoned from a sealed prospector tank.' },
  beacon:     { title: 'Beacon of Nulle', body: 'A ninth world wakes on the chart: NULLE, far north-east.' },
  skimmers:   { title: 'Skimmer Rigs', body: 'Cloud skimmers fitted. Scooping at The Gasp is 60% faster.' },
  forge:      { title: 'Forge Metal', body: 'Hull patched +45 and reinforced: max hull is now 115.' },
  spores:     { title: 'Medspore Bloom', body: 'Spores knit the hull: slow repair while you fly.' },
  charts:     { title: 'Storm Charts', body: 'The Scar is mapped. Radiation drain inside it drops by 75%.' },
  vault:      { title: 'Cartographer\'s Vault', body: '+60 data recovered from the drowned archive.' },
  probe:      { title: 'Ancient Probe', body: 'Its last survey uploads: every world shows on the minimap.' },
  stormheart: { title: 'Stormheart Crystal', body: '+120 data. The storm itself, bottled. priceless.' },
};

export function buildSector(seed) {
  const rng = mulberry32(seed);
  const worlds = WORLD_DEFS.map((d) => ({
    ...d,
    charted: false,
    revealed: !d.hidden,
    scan: 0,
    wobble: rng() * Math.PI * 2,
  }));
  const station = { name: 'Meridian Station', x: 660, y: 1960, r: 46, ring: 118, spin: 0 };

  const rocks = [];
  let guard = 0;
  while (rocks.length < 46 && guard++ < 900) {
    const x = range(rng, 160, SECTOR_W - 160);
    const y = range(rng, 160, SECTOR_H - 160);
    const clear = worlds.every((w) => Math.hypot(w.x - x, w.y - y) > w.r + 190)
      && Math.hypot(station.x - x, station.y - y) > 260
      && !(x > SCAR.x0 - 60 && x < SCAR.x1 + 60);
    if (!clear) continue;
    rocks.push({
      x, y,
      r: range(rng, 10, 26),
      vx: range(rng, -7, 7), vy: range(rng, -7, 7),
      rot: rng() * Math.PI * 2, vr: range(rng, -0.4, 0.4),
      jag: Array.from({ length: 9 }, () => range(rng, 0.72, 1.18)),
    });
  }

  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = [1050, 680, 330][layer];
    for (let i = 0; i < count; i++) {
      stars.push({ x: rng() * SECTOR_W, y: rng() * SECTOR_H, layer, tw: rng() * Math.PI * 2 });
    }
  }
  return { worlds, station, rocks, stars };
}

export function worldById(sector, id) {
  return sector.worlds.find((w) => w.id === id);
}
