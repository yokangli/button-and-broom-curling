// ai.js — the rival skip. It reads the house the way a club skip does:
// take out a counting opponent stone when one threatens, draw to the button
// when the house is empty or friendly, guard a lead late in the end, and
// always respect the hammer. Candidate shots are graded by running the real
// physics (simulateShot) and scoring the resulting position, then a human
// amount of delivery error is added so the game stays beatable.

import { SHEET, MATCH, drawSpeedFor } from './config.js';
import { simulateShot, inHouse, distToButton } from './physics.js';

const AI = 1, YOU = 0;

/** Stones of a team that currently count, best first. */
export function countingStones(stones, team) {
  const mine = stones.filter((s) => s.team === team && inHouse(s)).sort((a, b) => distToButton(a) - distToButton(b));
  const theirs = stones.filter((s) => s.team !== team && inHouse(s)).sort((a, b) => distToButton(a) - distToButton(b));
  if (!mine.length) return [];
  if (!theirs.length) return mine;
  return mine.filter((s) => distToButton(s) < distToButton(theirs[0]));
}

/** Score an end: { team, points } — closest stone's team counts, or a blank. */
export function scoreEnd(stones) {
  for (const team of [YOU, AI]) {
    const counting = countingStones(stones, team);
    if (counting.length) return { team, points: counting.length };
  }
  return { team: -1, points: 0 };
}

/**
 * Position value from the AI's point of view: counting stones dominate,
 * proximity breaks ties, guards in front of the house are worth a little,
 * and opponent counters are punished extra when the AI holds hammer.
 */
function evaluate(stones, hammer) {
  let value = 0;
  const aiCount = countingStones(stones, AI).length;
  const youCount = countingStones(stones, YOU).length;
  value += aiCount * 100 - youCount * (hammer === AI ? 130 : 100);
  for (const s of stones) {
    if (s.out) continue;
    const d = distToButton(s);
    const sign = s.team === AI ? 1 : -1;
    if (inHouse(s)) value += sign * Math.max(0, 40 - d * 0.22);
    else if (s.x > SHEET.hogX && s.x < SHEET.houseX - SHEET.houseRadius && Math.abs(s.y - SHEET.centerY) < 90) {
      value += sign * 9; // a guard
    }
  }
  return value;
}

const aimAt = (x, y) => Math.atan2(y - SHEET.centerY, x - SHEET.hackX);

/** Candidate deliveries: draws, guards, freezes and take-outs at several weights. */
function candidates(stones, stonesLeft) {
  const list = [];
  const drawDist = SHEET.houseX - SHEET.hackX;
  // Draws to the button and to either side of it, both handles.
  for (const dy of [-46, 0, 46]) {
    for (const spin of [-0.8, 0.8]) {
      // Draws are swept, so the release is a touch under full draw weight:
      // the brushes carry the stone the last stretch onto the button.
      list.push({ kind: 'draw', angle: aimAt(SHEET.houseX, SHEET.centerY + dy) - spin * 0.045, speed: drawSpeedFor(drawDist) * 0.95, spin });
    }
  }
  // Guards on the centre line in front of the house.
  for (const gx of [760, 830]) {
    list.push({ kind: 'guard', angle: aimAt(gx, SHEET.centerY), speed: drawSpeedFor(gx - SHEET.hackX) * 0.95, spin: 0.5 });
  }
  // Take-outs on every opponent stone in or near the house, two weights.
  for (const target of stones.filter((s) => s.team === YOU && !s.out && s.x > SHEET.hogX)) {
    for (const pace of [1.28, 1.5]) {
      list.push({
        kind: 'takeout',
        angle: aimAt(target.x, target.y),
        speed: drawSpeedFor(target.x - SHEET.hackX) * pace,
        spin: target.y < SHEET.centerY ? 0.35 : -0.35,
      });
    }
    // Freeze: draw weight right onto the opponent stone.
    list.push({ kind: 'freeze', angle: aimAt(target.x, target.y), speed: drawSpeedFor(target.x - SHEET.hackX) * 0.97, spin: 0.4 });
  }
  // With the last stone and no threat, a soft draw for a second point.
  if (stonesLeft === 1) {
    list.push({ kind: 'draw', angle: aimAt(SHEET.houseX, SHEET.centerY - 30), speed: drawSpeedFor(drawDist) * 0.94, spin: -0.6 });
  }
  return list;
}

/**
 * Pick the rival's next delivery. Returns { angle, speed, spin, kind, sweep }
 * where sweep says whether its sweepers will brush (draws and freezes yes,
 * take-outs mostly no — real curling, and it bends the line visibly).
 * `rival` is the ladder rung being faced (config.js RIVALS): its `error`
 * scales the delivery error and its `blunder` chance makes it settle for a
 * lesser candidate, so Mara the Reader is beatable and Sovereign is not.
 */
export function chooseAiShot(state, rival = { error: 1, blunder: 0 }) {
  const stonesLeft = MATCH.stonesPerEnd - state.thrown[AI];
  const graded = [];
  for (const cand of candidates(state.stones, stonesLeft)) {
    const sweep = cand.kind === 'draw' || cand.kind === 'freeze' || cand.kind === 'guard';
    const result = simulateShot(state.stones, { team: AI, ...cand },
      sweep ? (s) => s.x > SHEET.hogX - 120 && Math.hypot(s.vx, s.vy) < 260 : null);
    const value = evaluate(result.stones, state.hammer) + (cand.kind === 'takeout' ? 4 : 0);
    graded.push({ ...cand, value, sweep });
  }
  graded.sort((a, b) => b.value - a.value);
  let best = graded[0];
  if (rival.blunder > 0 && graded.length > 3 && Math.random() < rival.blunder) {
    // A weaker skip sometimes calls the second-best idea in the house.
    best = graded[1 + Math.floor(Math.random() * Math.min(3, graded.length - 1))];
  }
  // Delivery error: scaled by the rival's skill, a touch worse on take-outs.
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
  best.angle += gauss() * 0.011 * rival.error;
  best.speed *= 1 + gauss() * (best.kind === 'takeout' ? 0.035 : 0.022) * rival.error;
  best.spin += gauss() * 0.15 * rival.error;
  return best;
}
