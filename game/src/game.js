// game.js — the survey itself: flight, scanning, discoveries, docking,
// scooping, the Scar, the storm, and the win/lose flow. Also carries the
// deterministic screenshot scenes (?shot=cover|sector|discovery|complete)
// and a self-flying autopilot (?test=win) used to prove the game is
// winnable end to end in a headless browser.

import { buildSector, worldById, DISCOVERY_TEXT, SECTOR_W, SECTOR_H, SCAR, STORM_SECONDS } from './sector.js';
import { createShip, stepShip, speedOf, bounceOff } from './craft.js';
import { drawScene, scanRingRadius } from './render.js';
import { drawHud } from './hud.js';
import { SoundBank } from './audio.js';

const VIEW_W = 1280, VIEW_H = 800;

export function startGame(canvas) {
  const ctx = canvas.getContext('2d');
  const q = new URLSearchParams(location.search);
  const seed = Number(q.get('seed') || 7);
  const shot = q.get('shot');
  const testWin = q.get('test') === 'win';
  const timeScale = testWin ? Number(q.get('ts') || 5) : 1;

  const S = {
    sector: buildSector(seed),
    ship: null, time: 0, elapsed: 0,
    stormLeft: STORM_SECONDS, stormX: -900,
    mode: 'title', log: [], banner: null,
    flags: { charts: false, spores: false, probe: false, skimmers: false },
    scanTarget: null, nearStation: false, scooping: false, inScar: false,
    particles: [], buttons: [], loseReason: '',
    sounds: new SoundBank(), frozen: false, zoom: 1,
    camX: 0, camY: 0, pingTimer: 0, alarmTimer: 0, scoopTimer: 0,
  };
  S.ship = createShip(S.sector.station.x - 170, S.sector.station.y + 30);
  window.__verge = S;

  const input = { left: false, right: false, thrust: false, brake: false };
  const KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'thrust', KeyW: 'thrust', ArrowDown: 'brake', KeyS: 'brake',
  };
  addEventListener('keydown', (e) => {
    S.sounds.unlock();
    const k = KEYMAP[e.code];
    if (k) { input[k] = true; e.preventDefault(); }
    if (e.code === 'KeyE') toggleDock();
    if (e.code === 'KeyM') S.sounds.muted = !S.sounds.muted;
    if ((e.code === 'Space' || e.code === 'Enter') && S.mode === 'title') launch();
  });
  addEventListener('keyup', (e) => { const k = KEYMAP[e.code]; if (k) input[k] = false; });
  canvas.addEventListener('pointerdown', (e) => {
    S.sounds.unlock();
    const rect = canvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left) * (VIEW_W / rect.width);
    const my = (e.clientY - rect.top) * (VIEW_H / rect.height);
    for (const b of S.buttons) {
      if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
        if (b.id === 'launch') launch();
        if (b.id === 'again') resetRun();
      }
    }
  });

  function launch() { if (S.mode === 'title') { S.mode = 'play'; S.buttons = []; } }
  function resetRun() {
    const fresh = buildSector(seed);
    S.sector = fresh;
    S.ship = createShip(fresh.station.x - 170, fresh.station.y + 30);
    S.elapsed = 0; S.stormLeft = STORM_SECONDS; S.log = [];
    S.flags = { charts: false, spores: false, probe: false, skimmers: false };
    S.banner = null; S.mode = 'play'; S.buttons = [];
    log('Survey begun', 'Chart all nine worlds before the storm front closes.', '#8be0ff');
  }

  function log(head, body, color = '#ffe9a8') {
    S.log.push({ head, body, color });
    if (S.log.length > 24) S.log.shift();
  }

  function toggleDock() {
    if (S.mode !== 'play') return;
    if (S.ship.docked) { S.ship.docked = false; S.sounds.dock(); return; }
    if (S.nearStation && speedOf(S.ship) < 45) {
      S.ship.docked = true; S.ship.vx = 0; S.ship.vy = 0; S.sounds.dock();
      log('Docked — Meridian Station', 'Fuel and repairs draw on survey data while docked.', '#9fd8ef');
    }
  }

  function applyDiscovery(world) {
    const ship = S.ship;
    switch (world.discovery) {
      case 'cache': ship.fuel = Math.min(ship.fuelMax, ship.fuel + 40); break;
      case 'beacon': { const n = worldById(S.sector, 'nulle'); if (n) n.revealed = true; break; }
      case 'skimmers': S.flags.skimmers = true; break;
      case 'forge': ship.hullMax = 115; ship.hull = Math.min(115, ship.hull + 45); break;
      case 'spores': S.flags.spores = true; break;
      case 'charts': S.flags.charts = true; break;
      case 'vault': ship.data += 60; break;
      case 'probe': S.flags.probe = true; break;
      case 'stormheart': ship.data += 120; break;
    }
  }

  function chartWorld(world) {
    world.charted = true; world.scan = 0;
    S.ship.data += 12;
    const d = DISCOVERY_TEXT[world.discovery];
    log(`${world.name} charted`, world.blurb, '#6effaa');
    if (d) {
      applyDiscovery(world);
      log('Discovery — ' + d.title, d.body, '#ffe97a');
      S.banner = { title: d.title.toUpperCase(), from: S.time, until: S.time + 3.4 };
      S.sounds.discovery();
      burst(world.x, world.y, '#ffe97a', 26);
    } else S.sounds.charted();
    if (S.sector.worlds.every((w) => w.charted)) {
      S.mode = 'won'; S.sounds.win(); markResult('won');
    }
  }

  function burst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 30 + Math.random() * 90;
      S.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 2 + Math.random() * 2.4, color, life: 0.9, maxLife: 0.9 });
    }
  }

  function lose(reason) {
    if (S.mode !== 'play') return;
    S.mode = 'lost'; S.loseReason = reason; S.sounds.lose(); markResult('lost');
  }

  function markResult(result) {
    document.title = `VERGE-RESULT: ${result}`;
    document.body.dataset.result = result;
  }

  // ---- autopilot: flies the real game with the real input path ----
  const pilot = { target: null, phase: 'fly' };
  function runAutopilot(dt) {
    const ship = S.ship;
    input.left = input.right = input.thrust = input.brake = false;
    if (ship.docked) {
      const fuelDone = ship.fuel > ship.fuelMax - 8;
      const hullDone = ship.hull > ship.hullMax - 20;
      if ((fuelDone && hullDone) || ship.data < 1) { toggleDock(); pilot.target = null; }
      return;
    }
    if (pilot.target?.station && ship.fuel > 90) pilot.target = null;
    if (ship.fuel < 30 && !pilot.target?.station) pilot.target = null;
    if (!pilot.target || (pilot.target.world && pilot.target.world.charted)) {
      if (ship.fuel < 34) pilot.target = { station: true, x: S.sector.station.x, y: S.sector.station.y, ring: S.sector.station.ring };
      else {
        let best = null, bd = Infinity;
        for (const w of S.sector.worlds) {
          if (w.charted || !w.revealed) continue;
          const d = Math.hypot(w.x - ship.x, w.y - ship.y);
          if (d < bd) { bd = d; best = w; }
        }
        pilot.target = best ? { world: best, x: best.x, y: best.y, ring: scanRingRadius(best) - 14 } : null;
      }
    }
    const t = pilot.target;
    if (!t) return;
    const dx = t.x - ship.x, dy = t.y - ship.y;
    const distT = Math.hypot(dx, dy);
    if (t.station && distT < t.ring && speedOf(ship) < 42) { toggleDock(); return; }
    const want = Math.atan2(dy, dx);
    let diff = want - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (diff < -0.07) input.left = true;
    if (diff > 0.07) input.right = true;
    const sp = speedOf(ship);
    if (Math.abs(diff) < 0.55 && distT > t.ring * 0.8) input.thrust = true;
    if (distT < t.ring + 60 && sp > 42) input.brake = true;
    if (distT < t.ring && sp > 52) input.brake = true;
  }

  function update(dt) {
    const ship = S.ship;
    const st = S.sector.station;
    S.nearStation = Math.hypot(ship.x - st.x, ship.y - st.y) < st.ring + 6;

    if (ship.docked) {
      ship.x = st.x - st.ring + 26; ship.y = st.y + 44;
      const fuelNeed = ship.fuelMax - ship.fuel, hullNeed = ship.hullMax - ship.hull;
      if (fuelNeed > 0.05 && ship.data > 0.02) { const take = Math.min(fuelNeed, 17 * dt, ship.data / 0.05); ship.fuel += take; ship.data -= take * 0.05; }
      if (hullNeed > 0.05 && ship.data > 0.02) { const take = Math.min(hullNeed, 8 * dt, ship.data / 0.12); ship.hull += take; ship.data -= take * 0.12; }
      return;
    }

    S.inScar = ship.x > SCAR.x0 && ship.x < SCAR.x1;
    stepShip(ship, input, dt, S.inScar ? 1.5 : 1);
    S.sounds.setThrust(ship.thrusting && S.mode === 'play');

    if (ship.x < 24) { ship.x = 24; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > SECTOR_W - 24) { ship.x = SECTOR_W - 24; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < 24) { ship.y = 24; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > SECTOR_H - 24) { ship.y = SECTOR_H - 24; ship.vy = -Math.abs(ship.vy) * 0.5; }

    for (const rock of S.sector.rocks) {
      rock.x += rock.vx * dt; rock.y += rock.vy * dt; rock.rot += rock.vr * dt;
      if (rock.x < 30 || rock.x > SECTOR_W - 30) rock.vx *= -1;
      if (rock.y < 30 || rock.y > SECTOR_H - 30) rock.vy *= -1;
      const impact = bounceOff(ship, rock.x, rock.y, rock.r);
      if (impact > 55 && ship.hurtCooldown <= 0) {
        ship.hull -= Math.min(16, impact * 0.085);
        ship.hurtCooldown = 0.8;
        S.sounds.hurt();
        burst(ship.x, ship.y, '#ff9a7a', 10);
      }
    }
    bounceOff(ship, st.x, st.y, st.r + 4);
    for (const w of S.sector.worlds) {
      const impact = bounceOff(ship, w.x, w.y, w.r);
      if (impact > 130 && ship.hurtCooldown <= 0) {
        ship.hull -= Math.min(12, impact * 0.05);
        ship.hurtCooldown = 0.8; S.sounds.hurt();
      }
    }

    // scanning
    let target = null;
    for (const w of S.sector.worlds) {
      if (w.charted || !w.revealed) continue;
      if (Math.hypot(w.x - ship.x, w.y - ship.y) < scanRingRadius(w)) { target = w; break; }
    }
    S.scanTarget = target;
    if (target) {
      if (speedOf(ship) < 55) {
        target.scan += dt / 2.6;
        S.pingTimer -= dt;
        if (S.pingTimer <= 0) { S.sounds.scanPing(target.scan); S.pingTimer = 0.38; }
        if (Math.random() < dt * 8) S.particles.push({ x: ship.x + (Math.random() - 0.5) * 30, y: ship.y + (Math.random() - 0.5) * 30, vx: (target.x - ship.x) * 0.24, vy: (target.y - ship.y) * 0.24, r: 1.8, color: '#ffe97a', life: 0.7, maxLife: 0.7 });
        if (target.scan >= 1) chartWorld(target);
      } else target.scan = Math.max(0, target.scan - dt * 0.7);
    }
    for (const w of S.sector.worlds) if (w !== target && w.scan > 0) w.scan = Math.max(0, w.scan - dt * 0.5);

    // scooping at the Gasp
    const gasp = worldById(S.sector, 'gasp');
    S.scooping = false;
    if (gasp) {
      const d = Math.hypot(gasp.x - ship.x, gasp.y - ship.y);
      if (d > gasp.r + 4 && d < gasp.r + 64 && speedOf(ship) < 235 && ship.fuel < ship.fuelMax) {
        S.scooping = true;
        ship.fuel = Math.min(ship.fuelMax, ship.fuel + 7.5 * (S.flags.skimmers ? 1.6 : 1) * dt);
        ship.hull -= 1.6 * dt;
        S.scoopTimer -= dt;
        if (S.scoopTimer <= 0) { S.sounds.scoop(); S.scoopTimer = 0.22; }
        S.particles.push({ x: ship.x, y: ship.y, vx: -ship.vx * 0.3 + (Math.random() - 0.5) * 22, vy: -ship.vy * 0.3 + (Math.random() - 0.5) * 22, r: 2.4, color: '#c9a7ff', life: 0.5, maxLife: 0.5 });
      }
    }

    if (S.inScar) {
      ship.hull -= (S.flags.charts ? 0.55 : 2.2) * dt;
      S.alarmTimer -= dt;
      if (S.alarmTimer <= 0) { S.sounds.alarm(); S.alarmTimer = 1.1; }
    }
    if (S.flags.spores && ship.hull > 0) ship.hull = Math.min(ship.hullMax, ship.hull + 0.7 * dt);

    // storm
    S.elapsed += dt;
    S.stormLeft = STORM_SECONDS - S.elapsed;
    S.stormX = -900 + (S.elapsed / STORM_SECONDS) * (SECTOR_W + 1150);
    if (S.stormLeft <= 0) lose('The storm front closed over the sector. The chart stays unfinished.');
    if (ship.hull <= 0) lose(S.inScar ? 'Radiation in the Scar burned through the hull.' : 'The hull gave way. The Kestrel drifts, silent.');
    if (ship.fuel <= 0 && speedOf(ship) < 8 && !S.scanTarget) lose('Out of fuel and adrift, too far from any dock.');

    if (ship.thrusting && Math.random() < dt * 22) {
      S.particles.push({ x: ship.x - Math.cos(ship.angle) * 16, y: ship.y - Math.sin(ship.angle) * 16, vx: -ship.vx * 0.2 + (Math.random() - 0.5) * 14, vy: -ship.vy * 0.2 + (Math.random() - 0.5) * 14, r: 1.7, color: '#ffb37a', life: 0.45, maxLife: 0.45 });
    }
  }

  function stepParticles(dt) {
    for (const p of S.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    S.particles = S.particles.filter((p) => p.life > 0);
  }

  // ---- deterministic screenshot scenes ----
  function stageShot(name) {
    const ship = S.ship;
    const vessik = worldById(S.sector, 'vessik');
    const thale = worldById(S.sector, 'thale');
    S.mode = 'play'; S.frozen = true;
    S.elapsed = 130; S.stormLeft = STORM_SECONDS - 130;
    S.stormX = -900 + (130 / STORM_SECONDS) * (SECTOR_W + 1150);
    if (name === 'cover') {
      vessik.charted = true;
      ship.data = 41; ship.fuel = 96; ship.hull = 92;
      ship.x = thale.x - 150; ship.y = thale.y + 96; ship.angle = -0.5; ship.thrusting = true;
      thale.scan = 0.55; S.scanTarget = thale;
      log('Vessik Prime charted', vessik.blurb, '#6effaa');
      log('Discovery — Prospector\'s Cache', '+40 fuel siphoned from a sealed prospector tank.', '#ffe97a');
    } else if (name === 'sector') {
      S.zoom = 0.46; S.camX = 2450; S.camY = 1700;
      vessik.charted = true;
      ship.x = 2080; ship.y = 1560; ship.angle = 0.5; ship.thrusting = true;
      ship.data = 42; ship.fuel = 104;
      S.elapsed = 74; S.stormLeft = STORM_SECONDS - 74;
      log('Vessik Prime charted', vessik.blurb, '#6effaa');
      log('Survey continues', 'Eight worlds to go. The Gasp and the Scar lie east.', '#8be0ff');
    } else if (name === 'discovery') {
      vessik.charted = true; thale.charted = true;
      worldById(S.sector, 'nulle').revealed = true;
      S.flags.skimmers = false;
      ship.data = 66; ship.fuel = 88; ship.hull = 97;
      ship.x = thale.x + 120; ship.y = thale.y - 80; ship.angle = 2.4;
      S.banner = { title: 'BEACON OF NULLE', from: -10, until: 1e9 };
      log('Vessik Prime charted', vessik.blurb, '#6effaa');
      log('Thale charted', thale.blurb, '#6effaa');
      log('Discovery — Beacon of Nulle', 'A ninth world wakes on the chart: NULLE, far north-east.', '#ffe97a');
    } else if (name === 'complete') {
      for (const w of S.sector.worlds) { w.charted = true; w.revealed = true; }
      S.flags.charts = true; S.flags.probe = true; S.flags.spores = true; S.flags.skimmers = true;
      ship.data = 248; ship.fuel = 44; ship.hull = 78; ship.hullMax = 115;
      const nulle = worldById(S.sector, 'nulle');
      ship.x = nulle.x - 190; ship.y = nulle.y + 130; ship.angle = -0.9;
      S.elapsed = 463; S.stormLeft = STORM_SECONDS - 463;
      S.stormX = -900 + (463 / STORM_SECONDS) * (SECTOR_W + 1150);
      log('Pythia charted', 'Something old is buried in this ice, still transmitting.', '#6effaa');
      log('Discovery — Stormheart Crystal', '+120 data. The storm itself, bottled.', '#ffe97a');
      log('Nulle charted', 'No chart carries it. The beacon insisted it was there.', '#6effaa');
      S.mode = 'won';
    }
  }

  // In test mode, run the whole survey synchronously at load: the pilot
  // flies the real update path at fixed steps until the run ends, so a
  // headless browser only has to load the page to prove the game winnable.
  function simulateAutopilot() {
    const step = 0.05;
    for (let i = 0; i < 24000 && S.mode === 'play'; i++) {
      runAutopilot(step);
      update(step);
      stepParticles(step);
    }
  }

  if (shot) stageShot(shot);
  else if (testWin) {
    S.mode = 'play';
    log('Survey begun', 'Chart all nine worlds before the storm front closes.', '#8be0ff');
    simulateAutopilot();
  }
  else log('Survey begun', 'Chart all nine worlds before the storm front closes.', '#8be0ff');

  let last = performance.now();
  function frame(now) {
    const rawDt = Math.min(0.033, (now - last) / 1000 || 0.016);
    last = now;
    S.time += rawDt;
    if (!S.frozen && S.mode === 'play') {
      const dt = rawDt * timeScale;
      if (testWin) runAutopilot(dt);
      update(dt);
      stepParticles(dt);
    } else if (S.mode === 'title') {
      S.ship.angle += rawDt * 0.14;
      stepParticles(rawDt);
    }
    // camera
    if (S.zoom === 1 || shot !== 'sector') {
      if (shot !== 'sector') { S.zoom = S.zoom === 0.52 && !shot ? 1 : S.zoom; }
      const halfW = VIEW_W / 2 / S.zoom, halfH = VIEW_H / 2 / S.zoom;
      if (shot !== 'sector') {
        S.camX = Math.max(halfW, Math.min(SECTOR_W - halfW, S.ship.x));
        S.camY = Math.max(halfH, Math.min(SECTOR_H - halfH, S.ship.y));
      }
    }
    S.buttons = S.mode === 'play' ? S.buttons.filter((b) => false) : S.buttons;
    if (S.mode === 'play') S.buttons = [];
    drawScene(ctx, S, { w: VIEW_W, h: VIEW_H, camX: S.camX, camY: S.camY, zoom: S.zoom });
    drawHud(ctx, S, VIEW_W, VIEW_H);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
