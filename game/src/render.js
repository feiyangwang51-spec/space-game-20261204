// render.js — everything drawn in world space: the parallax starfield, the
// Scar, the advancing storm front, Meridian Station, the nine worlds with
// their scan rings, the drifting rocks and the Kestrel herself.

import { SECTOR_W, SECTOR_H, SCAR } from './sector.js';
import { SHIP_RADIUS } from './craft.js';

export function drawScene(ctx, S, view) {
  const { w, h, camX, camY, zoom } = view;
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#050914');
  bg.addColorStop(0.55, '#04060f');
  bg.addColorStop(1, '#070a18');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-camX, -camY);

  drawStars(ctx, S, view);
  drawScar(ctx, S);
  drawStormFront(ctx, S);
  drawStation(ctx, S);
  for (const world of S.sector.worlds) drawWorld(ctx, S, world);
  for (const rock of S.sector.rocks) drawRock(ctx, rock);
  drawParticles(ctx, S);
  if (S.mode !== 'title') drawShip(ctx, S);

  ctx.restore();
}

function drawStars(ctx, S, view) {
  const { camX, camY } = view;
  for (const s of S.sector.stars) {
    const depth = [0.25, 0.5, 0.8][s.layer];
    const x = s.x + camX * (1 - depth) * 0.6;
    const y = s.y + camY * (1 - depth) * 0.6;
    const tw = 0.55 + 0.45 * Math.sin(S.time * (0.6 + s.layer * 0.4) + s.tw);
    ctx.globalAlpha = (0.3 + s.layer * 0.3) * tw;
    ctx.fillStyle = s.layer === 2 ? '#d8ecff' : '#93aed6';
    const r = s.layer === 2 ? 2.4 : s.layer === 1 ? 1.7 : 1.2;
    ctx.fillRect(x - r / 2, y - r / 2, r, r);
  }
  ctx.globalAlpha = 1;
}

function drawScar(ctx, S) {
  const grd = ctx.createLinearGradient(SCAR.x0, 0, SCAR.x1, 0);
  grd.addColorStop(0, 'rgba(255,90,40,0)');
  grd.addColorStop(0.5, 'rgba(255,110,50,0.16)');
  grd.addColorStop(1, 'rgba(255,90,40,0)');
  ctx.fillStyle = grd;
  ctx.fillRect(SCAR.x0, 0, SCAR.x1 - SCAR.x0, SECTOR_H);
  ctx.save();
  ctx.beginPath();
  ctx.rect(SCAR.x0, 0, SCAR.x1 - SCAR.x0, SECTOR_H);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,140,70,0.20)';
  ctx.lineWidth = 7;
  for (let i = -6; i < 26; i++) {
    const x = SCAR.x0 + i * 34 + Math.sin(S.time * 0.7 + i) * 9;
    ctx.beginPath();
    ctx.moveTo(x, -40);
    ctx.lineTo(x + 130, SECTOR_H + 40);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(255,170,110,0.85)';
  ctx.font = '600 25px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.save();
  ctx.translate((SCAR.x0 + SCAR.x1) / 2, 300);
  ctx.rotate(Math.PI / 2);
  ctx.fillText('THE SCAR — RADIATION BAND', 0, 0);
  ctx.restore();
}

function drawStormFront(ctx, S) {
  if (S.stormX < -700) return;
  const grd = ctx.createLinearGradient(S.stormX - 700, 0, S.stormX + 60, 0);
  grd.addColorStop(0, 'rgba(16,4,28,0.97)');
  grd.addColorStop(0.85, 'rgba(60,20,80,0.88)');
  grd.addColorStop(1, 'rgba(190,90,255,0.30)');
  ctx.fillStyle = grd;
  ctx.fillRect(S.stormX - 700, -100, 760, SECTOR_H + 200);
  ctx.strokeStyle = 'rgba(216,140,255,0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let y = -100; y <= SECTOR_H + 100; y += 46) {
    const x = S.stormX + Math.sin(y * 0.012 + S.time * 1.7) * 22;
    if (y === -100) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function drawStation(ctx, S) {
  const st = S.sector.station;
  ctx.save();
  ctx.translate(st.x, st.y);
  ctx.strokeStyle = 'rgba(120,220,255,0.5)';
  ctx.setLineDash([10, 12]);
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, st.ring, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.rotate(S.time * 0.12);
  ctx.strokeStyle = '#9fd8ef';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(0, 0, st.r, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 3; i++) {
    ctx.rotate((Math.PI * 2) / 3);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(st.r + 16, 0); ctx.stroke();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath(); ctx.arc(st.r + 20, 0, 5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.rotate(-S.time * 0.12);
  ctx.fillStyle = '#dff4ff';
  ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0b2233';
  ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  label(ctx, st.x, st.y - st.ring - 16, 'MERIDIAN STATION', '#9fd8ef');
  if (S.nearStation && !S.ship.docked) label(ctx, st.x, st.y + st.ring + 30, 'press E to dock', '#ffe9a8');
}

export function scanRingRadius(world) { return world.r + 96; }

function drawWorld(ctx, S, w) {
  if (!w.revealed) return;
  const ring = scanRingRadius(w);
  const isTarget = S.scanTarget === w;
  ctx.save();
  ctx.translate(w.x, w.y);

  if (w.kind === 'giant') {
    ctx.strokeStyle = 'rgba(201,167,255,0.30)';
    ctx.lineWidth = 15;
    ctx.beginPath(); ctx.arc(0, 0, w.r + 38, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(201,167,255,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, w.r + 68, 0, Math.PI * 2); ctx.stroke();
  }

  ctx.strokeStyle = w.charted ? 'rgba(110,255,170,0.55)' : isTarget ? 'rgba(255,231,150,0.95)' : 'rgba(160,200,255,0.4)';
  ctx.setLineDash([7, 9]);
  ctx.lineWidth = isTarget ? 3 : 2;
  ctx.beginPath(); ctx.arc(0, 0, ring, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);

  if (isTarget && w.scan > 0) {
    ctx.strokeStyle = '#ffe97a';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, ring, -Math.PI / 2, -Math.PI / 2 + w.scan * Math.PI * 2);
    ctx.stroke();
  }

  const body = ctx.createRadialGradient(-w.r * 0.35, -w.r * 0.35, w.r * 0.15, 0, 0, w.r * 1.05);
  body.addColorStop(0, w.colors[0]);
  body.addColorStop(1, w.colors[1]);
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(0, 0, w.r, 0, Math.PI * 2); ctx.fill();

  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, w.r, 0, Math.PI * 2); ctx.clip();
  if (w.kind === 'giant') {
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.13)' : 'rgba(40,10,80,0.16)';
      const yy = -w.r + (i + 0.5) * (w.r * 2 / 5) + Math.sin(S.time * 0.5 + i * 2) * 3;
      ctx.fillRect(-w.r, yy - w.r / 6, w.r * 2, w.r / 3);
    }
  } else if (w.kind === 'ocean' || w.kind === 'verdant') {
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    for (let i = 0; i < 4; i++) {
      const a = w.wobble + i * 1.7;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * w.r * 0.4, Math.sin(a * 1.3) * w.r * 0.42, w.r * 0.3, w.r * 0.16, a, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (w.kind === 'stormheart') {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, w.r * (0.35 + i * 0.24), S.time * (0.4 + i * 0.2), S.time * (0.4 + i * 0.2) + 3.6);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (let i = 0; i < 5; i++) {
      const a = w.wobble + i * 2.4;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * w.r * 0.5, Math.sin(a) * w.r * 0.45, w.r * (0.1 + (i % 3) * 0.05), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.beginPath(); ctx.arc(-w.r * 0.3, -w.r * 0.34, w.r * 0.55, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  if (w.charted) {
    ctx.fillStyle = '#6effaa';
    ctx.font = '700 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✓', w.r * 0.62, -w.r * 0.62);
  }
  ctx.restore();
  label(ctx, w.x, w.y - ring - 14, w.name.toUpperCase() + (w.charted ? ' · CHARTED' : ''), w.charted ? '#6effaa' : '#cfe2ff');
}

function label(ctx, x, y, text, color) {
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(2,6,16,0.65)';
  const tw = ctx.measureText(text).width;
  ctx.fillRect(x - tw / 2 - 8, y - 16, tw + 16, 24);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y + 3);
}

function drawRock(ctx, rock) {
  ctx.save();
  ctx.translate(rock.x, rock.y);
  ctx.rotate(rock.rot);
  ctx.fillStyle = '#6d6a72';
  ctx.strokeStyle = '#9a96a3';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < rock.jag.length; i++) {
    const a = (i / rock.jag.length) * Math.PI * 2;
    const rr = rock.r * rock.jag[i];
    if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawParticles(ctx, S) {
  for (const p of S.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawShip(ctx, S) {
  const ship = S.ship;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  if (ship.thrusting) {
    const flick = 16 + Math.sin(S.time * 41) * 5 + Math.random() * 4;
    const flame = ctx.createLinearGradient(-SHIP_RADIUS, 0, -SHIP_RADIUS - flick, 0);
    flame.addColorStop(0, 'rgba(255,240,180,0.95)');
    flame.addColorStop(0.4, 'rgba(255,150,60,0.8)');
    flame.addColorStop(1, 'rgba(255,80,30,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-SHIP_RADIUS + 2, -5.5);
    ctx.lineTo(-SHIP_RADIUS - flick, 0);
    ctx.lineTo(-SHIP_RADIUS + 2, 5.5);
    ctx.closePath(); ctx.fill();
  }
  ctx.rotate(ship.angle);
  const flash = ship.hurtCooldown > 0.45 && Math.floor(S.time * 14) % 2 === 0;
  ctx.fillStyle = flash ? '#ff7a6a' : '#eaf6ff';
  ctx.strokeStyle = '#57b7ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SHIP_RADIUS + 4, 0);
  ctx.lineTo(-SHIP_RADIUS, -9.5);
  ctx.lineTo(-SHIP_RADIUS + 4.5, 0);
  ctx.lineTo(-SHIP_RADIUS, 9.5);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#57b7ff';
  ctx.beginPath(); ctx.arc(2.5, 0, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  if (S.scanTarget && ship.docked === false) {
    ctx.strokeStyle = 'rgba(255,233,122,0.30)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(S.scanTarget.x, S.scanTarget.y); ctx.stroke();
  }
}
