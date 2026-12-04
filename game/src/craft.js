// craft.js — the survey skiff Kestrel: Newtonian drift flight. Thrust
// accelerates along the nose, nothing slows the ship but its own brake
// thrusters, and speed past the comfort cap is bled off by drag so a
// careless burn cannot fling the ship across the sector.

export const SHIP_RADIUS = 13;
const THRUST_ACCEL = 155;
const TURN_RATE = 2.7;
const BRAKE_DAMP = 2.4;
const SOFT_CAP = 330;
const FUEL_BURN = 2.0;

export function createShip(x, y) {
  return {
    x, y, vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: 130, fuelMax: 130,
    hull: 100, hullMax: 100,
    data: 30,
    thrusting: false, braking: false,
    hurtCooldown: 0, docked: false,
  };
}

export function speedOf(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

// input: {left, right, thrust, brake}. scarDrag multiplies the fuel burn.
export function stepShip(ship, input, dt, scarDrag = 1) {
  if (input.left) ship.angle -= TURN_RATE * dt;
  if (input.right) ship.angle += TURN_RATE * dt;
  ship.thrusting = false;
  if (input.thrust && ship.fuel > 0 && !ship.docked) {
    ship.vx += Math.cos(ship.angle) * THRUST_ACCEL * dt;
    ship.vy += Math.sin(ship.angle) * THRUST_ACCEL * dt;
    ship.fuel = Math.max(0, ship.fuel - FUEL_BURN * scarDrag * dt);
    ship.thrusting = true;
  }
  ship.braking = !!input.brake;
  if (input.brake) {
    const k = Math.max(0, 1 - BRAKE_DAMP * dt);
    ship.vx *= k; ship.vy *= k;
  }
  const sp = speedOf(ship);
  if (sp > SOFT_CAP) {
    const bleed = Math.max(0, 1 - 0.55 * dt);
    ship.vx *= bleed; ship.vy *= bleed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  if (ship.hurtCooldown > 0) ship.hurtCooldown -= dt;
}

// Bounce the ship off a round body (world, station core, rock). Returns
// impact speed so the caller can price the damage.
export function bounceOff(ship, cx, cy, cr) {
  const dx = ship.x - cx, dy = ship.y - cy;
  const d = Math.hypot(dx, dy) || 0.001;
  const min = cr + SHIP_RADIUS;
  if (d >= min) return 0;
  const nx = dx / d, ny = dy / d;
  ship.x = cx + nx * min;
  ship.y = cy + ny * min;
  const vn = ship.vx * nx + ship.vy * ny;
  const impact = Math.max(0, -vn);
  if (vn < 0) {
    ship.vx -= 1.55 * vn * nx;
    ship.vy -= 1.55 * vn * ny;
  }
  return impact;
}
