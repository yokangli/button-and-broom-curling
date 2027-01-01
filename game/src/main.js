// main.js — Button & Broom match state machine and input.
// Phases: menu -> aim (player) / aiThink -> sliding -> next turn ... ->
// endSummary -> next end (hammer to the team that did not score) -> over.
// Also stages deterministic ?shot=start|play|end scenes for screenshots.

import { VIEW, SHEET, MATCH, TEAMS, weightToSpeed, speedToWeight, drawSpeedFor } from './config.js';
import { makeStone, stepStones, anyMoving, simulateShot, applyHogRule } from './physics.js';
import { chooseAiShot, scoreEnd, countingStones } from './ai.js';
import {
  drawSheet, drawBrushTrail, drawStone, drawBrushes, drawAimGuide,
  drawScoreboard, drawControls, drawBanner, shotStone,
} from './render.js';
import { stoneClick, deliverySound, sweepSound, scoreChime, toggleMute } from './sound.js';

const canvas = document.getElementById('rink');
const ctx = canvas.getContext('2d');

const state = {
  phase: 'menu',           // menu | aim | aiThink | sliding | endSummary | over
  stones: [],
  end: 1,
  hammer: MATCH.playerFirstHammer ? 0 : 1,
  turn: 0,
  thrown: [0, 0],
  score: [0, 0],
  endScores: [],
  message: 'Welcome to the club.',
  sweeping: false,
  brushTrail: [],
  delivered: null,
  aiShot: null,
  aiTimer: 0,
  bannerButton: null,
  lastEnd: null,
};

// Player aim: angle from the hack, weight 0-100, handle direction.
const aim = { angle: 0, weight: speedToWeight(drawSpeedFor(SHEET.houseX - SHEET.hackX)), spin: 0.8 };
const keys = new Set();
let mouse = { x: SHEET.houseX, y: SHEET.centerY, down: false };

function newMatch() {
  state.end = 1;
  state.hammer = MATCH.playerFirstHammer ? 0 : 1;
  state.score = [0, 0];
  state.endScores = [];
  startEnd();
}

function startEnd() {
  state.stones = [];
  state.thrown = [0, 0];
  state.brushTrail = [];
  state.delivered = null;
  state.turn = 1 - state.hammer;   // non-hammer throws first, hammer keeps last stone
  state.message = `End ${state.end}: ${TEAMS[state.turn].name} to throw, ${TEAMS[state.hammer].name} holds hammer.`;
  beginTurn();
}

function beginTurn() {
  state.brushTrail = [];
  state.sweeping = false;
  if (state.turn === 0) {
    state.phase = 'aim';
    aim.angle = 0;
    state.message = 'Your stone — mouse aims, wheel sets weight, A/D handle, click to deliver.';
  } else {
    state.phase = 'aiThink';
    state.aiTimer = 1.15;
    state.aiShot = chooseAiShot(state);
    state.message = `Granite AI is reading the house… (${state.aiShot.kind})`;
  }
}

/** Release a stone for `team` with the given delivery. */
function deliver(team, angle, speed, spin, sweepPlan = null) {
  const stone = makeStone(team, SHEET.hackX, SHEET.centerY);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;
  stone.moving = true;
  state.stones.push(stone);
  state.delivered = stone;
  state.thrown[team]++;
  state.phase = 'sliding';
  state.sweepPlan = sweepPlan;
  state.message = team === 0 ? 'Away it goes — hold SPACE to sweep!' : 'Granite AI delivers…';
  deliverySound();
}

function finishDelivery() {
  applyHogRule(state.stones, state.delivered);
  state.sweeping = false;
  const shot = shotStone(state.stones);
  if (state.thrown[0] >= MATCH.stonesPerEnd && state.thrown[1] >= MATCH.stonesPerEnd) {
    finishEnd();
    return;
  }
  state.turn = 1 - state.turn;
  if (shot) {
    const counting = countingStones(state.stones, shot.team).length;
    state.message = `${TEAMS[shot.team].name} sits ${counting} — ${TEAMS[state.turn].name} to throw.`;
  }
  beginTurn();
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  const row = [0, 0];
  if (result.team >= 0) {
    row[result.team] = result.points;
    state.score[result.team] += result.points;
    // Hammer passes to the team that did not score; a blank end keeps it.
    state.hammer = 1 - result.team;
  }
  state.endScores.push(row);
  state.lastEnd = result;
  state.phase = state.end >= MATCH.ends ? 'over' : 'endSummary';
  state.message = result.team < 0
    ? `End ${state.end} blanked — hammer stays with ${TEAMS[state.hammer].name}.`
    : `${TEAMS[result.team].name} scores ${result.points} in end ${state.end}.`;
  scoreChime();
}

function nextEnd() {
  state.end++;
  startEnd();
}

// ---------------------------------------------------------------- input

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * VIEW.width / rect.width,
    y: (event.clientY - rect.top) * VIEW.height / rect.height,
  };
}

canvas.addEventListener('mousemove', (e) => {
  mouse = { ...canvasPos(e), down: mouse.down };
  if (state.phase === 'aim') {
    aim.angle = Math.atan2(mouse.y - SHEET.centerY, Math.max(60, mouse.x - SHEET.hackX));
    aim.angle = Math.max(-0.16, Math.min(0.16, aim.angle));
  }
});

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (state.phase === 'aim') aim.weight = clamp(aim.weight - Math.sign(e.deltaY) * 2.2, 0, 100);
}, { passive: false });

canvas.addEventListener('mousedown', (e) => {
  mouse.down = true;
  const p = canvasPos(e);
  if (state.bannerButton && inside(p, state.bannerButton)) {
    if (state.phase === 'menu' || state.phase === 'over') newMatch();
    else if (state.phase === 'endSummary') nextEnd();
    return;
  }
  if (state.phase === 'aim') {
    deliver(0, aim.angle, weightToSpeed(aim.weight), aim.spin);
  }
});
window.addEventListener('mouseup', () => { mouse.down = false; });

window.addEventListener('keydown', (e) => {
  keys.add(e.key.toLowerCase());
  if (e.key === ' ') e.preventDefault();
  if (state.phase === 'aim') {
    if (e.key.toLowerCase() === 'a') aim.spin = -Math.abs(aim.spin);
    if (e.key.toLowerCase() === 'd') aim.spin = Math.abs(aim.spin);
    if (e.key === 'Enter') deliver(0, aim.angle, weightToSpeed(aim.weight), aim.spin);
  }
  if ((state.phase === 'menu' || state.phase === 'over') && e.key === 'Enter') newMatch();
  else if (state.phase === 'endSummary' && e.key === 'Enter') nextEnd();
  if (e.key.toLowerCase() === 'r' && state.phase !== 'menu') newMatch();
  if (e.key.toLowerCase() === 'm') state.message = toggleMute() ? 'Sound off.' : 'Sound on.';
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const inside = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

// ---------------------------------------------------------------- update

let lastTime = performance.now();
let sweepNoiseAt = 0;

function update(now) {
  const dt = Math.min(0.033, (now - lastTime) / 1000);
  lastTime = now;

  if (state.phase === 'aim') {
    if (keys.has('arrowleft')) aim.angle = clamp(aim.angle - dt * 0.09, -0.16, 0.16);
    if (keys.has('arrowright')) aim.angle = clamp(aim.angle + dt * 0.09, -0.16, 0.16);
    if (keys.has('w') || keys.has('arrowup')) aim.weight = clamp(aim.weight + dt * 42, 0, 100);
    if (keys.has('s') || keys.has('arrowdown')) aim.weight = clamp(aim.weight - dt * 42, 0, 100);
    if (keys.has('q')) aim.spin = clamp(aim.spin - dt * 2.4, -1, 1);
    if (keys.has('e')) aim.spin = clamp(aim.spin + dt * 2.4, -1, 1);
  }

  if (state.phase === 'aiThink') {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) {
      const s = state.aiShot;
      deliver(1, s.angle, s.speed, s.spin,
        s.sweep ? (stone) => stone.x > SHEET.hogX - 120 && Math.hypot(stone.vx, stone.vy) < 260 : null);
    }
  }

  if (state.phase === 'sliding') {
    const stone = state.delivered;
    state.sweeping = state.turn === 0
      ? (keys.has(' ') || mouse.down) && stone && stone.moving
      : !!(state.sweepPlan && stone && stone.moving && state.sweepPlan(stone));
    if (state.sweeping && stone) {
      const v = Math.hypot(stone.vx, stone.vy) || 1;
      state.brushTrail.push({ x: stone.x + stone.vx / v * 42, y: stone.y + stone.vy / v * 42 });
      if (state.brushTrail.length > 220) state.brushTrail.shift();
      if (now - sweepNoiseAt > 170) { sweepSound(); sweepNoiseAt = now; }
    }
    for (const ev of stepStones(state.stones, dt, state.sweeping)) {
      if (ev.impact > 18) stoneClick(ev.impact);
    }
    if (!anyMoving(state.stones)) finishDelivery();
  }

  draw(now / 1000);
  requestAnimationFrame(update);
}

// ---------------------------------------------------------------- draw

function draw(t) {
  drawSheet(ctx);
  drawBrushTrail(ctx, state.brushTrail);

  if (state.phase === 'aim') {
    const preview = simulateShot(state.stones,
      { team: 0, angle: aim.angle, speed: weightToSpeed(aim.weight), spin: aim.spin });
    drawAimGuide(ctx, preview.path, 0);
    const ready = makeStone(0, SHEET.hackX, SHEET.centerY);
    ready.angle = aim.spin > 0 ? 0.5 : -0.5;
    drawStone(ctx, ready, true);
  }
  if (state.phase === 'aiThink' && state.aiShot) {
    const preview = simulateShot(state.stones, { team: 1, ...state.aiShot });
    drawAimGuide(ctx, preview.path, 1);
    drawStone(ctx, makeStone(1, SHEET.hackX, SHEET.centerY), true);
  }

  const shot = shotStone(state.stones);
  for (const s of state.stones) if (!s.out) drawStone(ctx, s, s === shot && state.phase !== 'sliding');
  if (state.phase === 'sliding' && state.sweeping && state.delivered) {
    drawBrushes(ctx, state.delivered, t);
  }

  drawScoreboard(ctx, state);
  drawControls(ctx, state, aim);
  state.bannerButton = null;

  if (state.phase === 'menu') {
    state.bannerButton = drawBanner(ctx, 'Button & Broom', [
      'A four-end club match against the Granite AI.',
      'Mouse aims · wheel sets weight · A/D chooses the handle',
      'Click to deliver, then hold SPACE to sweep:',
      'sweeping carries the stone farther and holds its line.',
      'Closest stone to the button scores. Hammer throws last.',
    ], 'START MATCH');
  } else if (state.phase === 'endSummary') {
    const r = state.lastEnd;
    state.bannerButton = drawBanner(ctx, `End ${state.end} complete`, [
      r.team < 0 ? 'Blank end — no score.' : `${TEAMS[r.team].name} scores ${r.points}.`,
      `Match score: YOU ${state.score[0]} — ${state.score[1]} GRANITE AI`,
      `Hammer for end ${state.end + 1}: ${TEAMS[state.hammer].name}`,
    ], `END ${state.end + 1}`);
  } else if (state.phase === 'over') {
    const won = state.score[0] > state.score[1];
    const tied = state.score[0] === state.score[1];
    state.bannerButton = drawBanner(ctx, tied ? 'Honours even' : won ? 'You take the match!' : 'Granite AI takes it', [
      `Final score: YOU ${state.score[0]} — ${state.score[1]} GRANITE AI`,
      ...state.endScores.map((row, i) => `End ${i + 1}:  ${row[0]} — ${row[1]}`),
    ], 'PLAY AGAIN');
  }
}

// ------------------------------------------------- staged screenshot scenes
// ?shot=start|play|end renders a fixed, complete-looking moment of a match so
// screenshots always show the sheet, both teams' stones, a brush trail, the
// end, the hammer and the score. Normal play ignores the parameter.

function stageShot(kind) {
  const place = (team, x, y, angle) => {
    const s = makeStone(team, x, y); s.angle = angle; state.stones.push(s); return s;
  };
  state.hammer = 0;
  if (kind === 'start') {
    // Title screen over a clean sheet: end 1, 0-0, no stones thrown yet.
    state.phase = 'menu';
    state.end = 1;
    state.score = [0, 0];
    state.endScores = [];
    state.thrown = [0, 0];
    state.brushTrail = [];
    state.message = 'Welcome to the club.';
  } else if (kind === 'play') {
    // Late in end 4: a crowded house, guards out front, and the player's
    // fifth stone sliding in under the brushes with the score at 3-2.
    state.phase = 'sliding';
    state.turn = 0;
    state.end = 4;
    state.score = [3, 2];
    state.endScores = [[2, 0], [0, 2], [1, 0]];
    place(0, SHEET.houseX + 6, SHEET.centerY, 0.4);          // sitting on the button
    place(1, SHEET.houseX - 30, SHEET.centerY - 34, 2.4);    // AI stone biting the 4ft
    place(0, SHEET.houseX + 38, SHEET.centerY - 52, 0.9);
    place(1, SHEET.houseX - 52, SHEET.centerY + 38, 5.0);
    place(0, SHEET.houseX + 66, SHEET.centerY + 40, 2.8);
    place(1, SHEET.houseX + 12, SHEET.centerY + 104, 1.7);
    place(0, SHEET.houseX - 112, SHEET.centerY - 82, 3.3);   // corner guard
    place(1, 852, SHEET.centerY + 6, 4.2);                   // centre guard
    place(1, 932, SHEET.centerY + 66, 1.1);                  // second guard
    const moving = place(0, 742, SHEET.centerY - 52, 0.6);
    moving.vx = 210; moving.vy = 26; moving.moving = true; moving.spin = 0.8;
    state.delivered = moving;
    state.sweeping = true;
    state.thrown = [5, 5];
    state.brushTrail = trailPoints(430, SHEET.centerY - 96, 784, SHEET.centerY - 46);
    state.message = 'Away it goes — hold SPACE to sweep!';
  } else {
    state.end = 4;
    state.score = [3, 2];
    state.endScores = [[2, 0], [0, 2], [1, 0]];
    state.phase = 'over';
    place(0, SHEET.houseX - 12, SHEET.centerY + 14, 0.3);
    place(0, SHEET.houseX + 44, SHEET.centerY - 30, 2.8);
    place(1, SHEET.houseX - 74, SHEET.centerY - 58, 5.4);
    place(1, 866, SHEET.centerY + 18, 1.1);
    place(0, SHEET.houseX + 96, SHEET.centerY + 66, 4.0);
    place(1, SHEET.houseX - 40, SHEET.centerY + 96, 3.7);
    state.endScores.push([2, 0]);
    state.score = [5, 2];
    state.thrown = [MATCH.stonesPerEnd, MATCH.stonesPerEnd];
    state.brushTrail = trailPoints(520, SHEET.centerY + 58, 900, SHEET.centerY + 22);
    state.message = 'You score 2 in end 4.';
  }
}

function trailPoints(x1, y1, x2, y2) {
  return Array.from({ length: 42 }, (_, i) => {
    const k = i / 41;
    return { x: x1 + (x2 - x1) * k, y: y1 + (y2 - y1) * k + Math.sin(k * Math.PI) * -26 };
  });
}

const shotKind = new URLSearchParams(location.search).get('shot');
if (shotKind) {
  stageShot(shotKind);
  draw(0);
  // Freeze the staged scene (no physics) so the capture is stable.
  setInterval(() => draw(0.35), 500);
} else {
  requestAnimationFrame(update);
}
