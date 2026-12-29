// physics.js — stone motion: sliding friction, curl from handle rotation,
// sweeping, and elastic stone-on-stone collisions. Pure functions over plain
// stone objects so the AI can simulate candidate shots with the same code.

import { SHEET, STONE_RADIUS, PHYSICS } from './config.js';

export function makeStone(team, x, y) {
  return {
    team, x, y, vx: 0, vy: 0,
    spin: 0,            // -1 (counter-clockwise handle) .. +1 (clockwise)
    angle: Math.random() * Math.PI * 2,
    moving: false, out: false, touched: false,
  };
}

export const speedOf = (s) => Math.hypot(s.vx, s.vy);
export const distToButton = (s) => Math.hypot(s.x - SHEET.houseX, s.y - SHEET.centerY);
export const inHouse = (s) => !s.out && distToButton(s) <= SHEET.houseRadius + STONE_RADIUS;

/**
 * Advance every stone by dt seconds.
 * `sweeping` is true while the delivering team brushes in front of the moving
 * stone: friction drops (it slides farther) and curl is held back (it runs
 * straighter) — the two real effects of sweeping, exaggerated a little so a
 * player can feel them.
 * Returns a list of collision events {a, b, impact} for sound and sparks.
 */
export function stepStones(stones, dt, sweeping) {
  const events = [];
  const h = dt / PHYSICS.substeps;
  for (let k = 0; k < PHYSICS.substeps; k++) {
    for (const s of stones) {
      if (s.out || !s.moving) continue;
      const v = speedOf(s);
      if (v <= PHYSICS.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
      const ux = s.vx / v, uy = s.vy / v;
      // Curl grows as the stone slows: the handle bites hardest late in the slide.
      const curl = s.spin * PHYSICS.curlAccel * (1.25 - Math.min(1, v / 520))
        * (sweeping ? PHYSICS.sweptCurl : 1);
      const friction = PHYSICS.friction * (sweeping ? PHYSICS.sweptFriction : 1);
      // Perpendicular to travel, sign set by the handle direction.
      s.vx += (-uy * curl - ux * friction) * h;
      s.vy += (ux * curl - uy * friction) * h;
      s.x += s.vx * h;
      s.y += s.vy * h;
      s.angle += s.spin * h * (0.6 + v / 300);
      if (s.x > SHEET.right + 30 || s.y < SHEET.top - 26 || s.y > SHEET.bottom + 26) {
        s.out = true; s.moving = false; s.vx = 0; s.vy = 0;
      }
    }
    collide(stones, events);
  }
  return events;
}

/** Equal-mass elastic collisions with positional separation. */
function collide(stones, events) {
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (a.out || b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy, min = STONE_RADIUS * 2;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
      const overlap = (min - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        const impulse = -(1 + PHYSICS.restitution) * rel / 2;
        a.vx -= impulse * nx; a.vy -= impulse * ny;
        b.vx += impulse * nx; b.vy += impulse * ny;
        a.moving = b.moving = true;
        a.touched = b.touched = true;
        a.spin *= 0.4; b.spin *= 0.4;   // contact kills most of the handle
        events.push({ a, b, impact: -rel });
      }
    }
  }
}

export const anyMoving = (stones) => stones.some((s) => s.moving && !s.out);

/**
 * Simulate one delivery on a cloned stone set until everything rests.
 * Used for the player's dotted aim guide and by the AI to grade candidate
 * shots. `sweepPlan` optionally sweeps while the stone is in a speed band.
 */
export function simulateShot(stones, shot, sweepPlan = null) {
  const clones = stones.filter((s) => !s.out).map((s) => ({ ...s, moving: false, vx: 0, vy: 0 }));
  const stone = makeStone(shot.team, SHEET.hackX, SHEET.centerY);
  stone.vx = Math.cos(shot.angle) * shot.speed;
  stone.vy = Math.sin(shot.angle) * shot.speed;
  stone.spin = shot.spin;
  stone.moving = true;
  clones.push(stone);
  const path = [{ x: stone.x, y: stone.y }];
  let guard = 0;
  while (anyMoving(clones) && guard++ < 60 * 30) {
    const sweeping = sweepPlan ? sweepPlan(stone) : false;
    stepStones(clones, 1 / 60, sweeping);
    if (guard % 4 === 0) path.push({ x: stone.x, y: stone.y });
  }
  applyHogRule(clones, stone);
  return { stones: clones, stone, path };
}

/** A delivered stone that stops short of the hog line untouched is removed. */
export function applyHogRule(stones, delivered) {
  if (delivered && !delivered.out && !delivered.touched && delivered.x < SHEET.hogX) {
    delivered.out = true;
  }
  return stones;
}
