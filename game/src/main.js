// main.js — Button & Broom: the Lantern Bonspiel. Match state machine and
// input: menu (pick a rival from the ladder) -> aim (shot calls 1-5 set a
// recommended line and weight, mouse fine-tunes) / aiThink -> sliding with
// sweeping -> next turn ... -> endSummary -> next end (hammer to the team
// that did not score) -> over, where a win climbs the rival ladder.
// Also stages deterministic ?shot=start|aim|play|end scenes for screenshots.

import { VIEW, SHEET, MATCH, RIVALS, SHOT_CALLS, weightToSpeed, speedToWeight, drawSpeedFor } from './config.js';
import { makeStone, stepStones, anyMoving, simulateShot, applyHogRule, distToButton } from './physics.js';
import { chooseAiShot, scoreEnd, countingStones } from './ai.js';
import {
  drawSheet, drawBrushTrail, drawStone, drawSweepers, drawSkip, drawDeliverer,
  drawAimGuide, drawScoreboard, drawControls, drawBanner, drawMenu,
  drawShotCallPanel, drawRivalCard, drawEventBanner, shotStone,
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
  menuRects: null,
  lastEnd: null,
  rival: 0,                // rung on the rival ladder (config.js RIVALS)
  shotCall: 1,             // selected shot call (config.js SHOT_CALLS), DRAW
  banner: null,            // { text, until } count ribbon after a delivery
  matchWon: false,
};

const rival = () => RIVALS[state.rival];
const teamName = (team) => (team === 0 ? 'YOU' : rival().short);

// Player aim: angle from the hack, weight 0-100, handle direction.
const aim = { angle: 0, weight: speedToWeight(drawSpeedFor(SHEET.houseX - SHEET.hackX)), spin: 0.8 };
const keys = new Set();
let mouse = { x: SHEET.houseX, y: SHEET.centerY, down: false };

function newMatch(climb = false) {
  // Winning a match climbs the ladder: the next match faces the next skip.
  if (climb && state.matchWon && state.rival < RIVALS.length - 1) state.rival++;
  state.matchWon = false;
  state.banner = null;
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
  state.message = `End ${state.end} vs ${rival().name}: ${teamName(state.turn)} to throw, ${teamName(state.hammer)} holds hammer.`;
  beginTurn();
}

function beginTurn() {
  state.brushTrail = [];
  state.sweeping = false;
  if (state.turn === 0) {
    state.phase = 'aim';
    aim.angle = 0;
    state.message = 'Your stone — call 1–5 or aim with the mouse, click to deliver.';
  } else {
    state.phase = 'aiThink';
    state.aiTimer = 1.15;
    state.aiShot = chooseAiShot(state, rival());
    state.message = `${rival().name} is reading the house… (${state.aiShot.kind})`;
  }
}

/**
 * Shout a shot call (keys 1-5): set the recommended line and weight for a
 * guard, draw, freeze, takeout or peel against the current house. The mouse
 * and wheel still fine-tune afterwards; the dotted guide shows the result.
 */
function applyShotCall(index) {
  const call = SHOT_CALLS[index];
  if (!call) return;
  state.shotCall = index;
  const opponents = state.stones.filter((s) => s.team === 1 && !s.out && s.x > SHEET.hogX);
  const byButton = [...opponents].sort((a, b) => distToButton(a) - distToButton(b));
  const shot = byButton[0];                                   // their counting stone
  const guard = opponents
    .filter((s) => s.x < SHEET.houseX - SHEET.houseRadius + 30)
    .sort((a, b) => Math.abs(a.y - SHEET.centerY) - Math.abs(b.y - SHEET.centerY))[0];
  let tx = SHEET.houseX, ty = SHEET.centerY, pace = 1.005, note = '';
  if (call.name === 'GUARD') {
    // In front of the house, shading toward their shot stone if there is one.
    tx = 848; ty = shot ? SHEET.centerY + (shot.y - SHEET.centerY) * 0.55 : SHEET.centerY;
    pace = 0.995;
  } else if (call.name === 'DRAW') {
    tx = SHEET.houseX; ty = SHEET.centerY; pace = 1.005;
  } else if (call.name === 'FREEZE') {
    if (shot) { tx = shot.x; ty = shot.y; pace = 1.02; }
    else { tx = SHEET.houseX - 66; ty = SHEET.centerY; pace = 1.0; note = ' (no target — draw to the front)'; }
  } else if (call.name === 'TAKEOUT') {
    if (shot) { tx = shot.x; ty = shot.y; pace = 1.34; }
    else { tx = SHEET.houseX; ty = SHEET.centerY; pace = 1.3; note = ' (house empty — hit weight)'; }
  } else if (call.name === 'PEEL') {
    const target = guard || shot;
    if (target) { tx = target.x; ty = target.y; pace = 1.58; }
    else { tx = SHEET.houseX; ty = SHEET.centerY; pace = 1.55; note = ' (no guard — peel weight)'; }
  }
  const dist = Math.hypot(tx - SHEET.hackX, ty - SHEET.centerY);
  // Aim a touch against the handle so the curl brings the stone onto target;
  // hit-weight shots curl less, so they need less allowance.
  const curlAllowance = pace > 1.2 ? 0.012 : 0.03;
  aim.angle = clamp(Math.atan2(ty - SHEET.centerY, tx - SHEET.hackX) - aim.spin * curlAllowance, -0.16, 0.16);
  aim.weight = clamp(speedToWeight(drawSpeedFor(dist) * pace), 0, 100);
  state.message = `Call: ${call.name} — ${call.desc.toLowerCase()}${note}. Click to deliver.`;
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
  state.message = team === 0 ? 'Away it goes — hold SPACE to sweep!' : `${rival().name} delivers…`;
  deliverySound();
}

function finishDelivery() {
  applyHogRule(state.stones, state.delivered);
  state.sweeping = false;
  const shot = shotStone(state.stones);
  // Count ribbon: who is sitting shot, and for how many.
  const now = performance.now() / 1000;
  if (shot) {
    const counting = countingStones(state.stones, shot.team).length;
    state.banner = {
      text: shot.team === 0 ? `YOU COUNT ${counting}` : `${rival().short} COUNTS ${counting}`,
      until: now + 2.4,
    };
  } else {
    state.banner = { text: 'HOUSE EMPTY', until: now + 2.4 };
  }
  if (state.thrown[0] >= MATCH.stonesPerEnd && state.thrown[1] >= MATCH.stonesPerEnd) {
    finishEnd();
    return;
  }
  state.turn = 1 - state.turn;
  const nextMessage = shot
    ? `${teamName(shot.team)} sits ${countingStones(state.stones, shot.team).length} — ${teamName(state.turn)} to throw.`
    : null;
  beginTurn();
  if (nextMessage && state.turn === 1) state.message = nextMessage;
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
  if (state.phase === 'over') state.matchWon = state.score[0] > state.score[1];
  state.message = result.team < 0
    ? `End ${state.end} blanked — hammer stays with ${teamName(state.hammer)}.`
    : `${teamName(result.team)} scores ${result.points} in end ${state.end}.`;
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
  if (state.phase === 'menu' && state.menuRects) {
    const rung = state.menuRects.rivalRects.findIndex((r) => inside(p, r));
    if (rung >= 0) {
      state.rival = rung;
      state.message = `Next opponent: ${rival().name} — ${rival().title}.`;
      return;
    }
  }
  if (state.bannerButton && inside(p, state.bannerButton)) {
    if (state.phase === 'menu') newMatch();
    else if (state.phase === 'over') newMatch(true);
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
    if (e.key >= '1' && e.key <= '5') applyShotCall(Number(e.key) - 1);
    if (e.key === 'Enter') deliver(0, aim.angle, weightToSpeed(aim.weight), aim.spin);
  }
  if (state.phase === 'menu') {
    if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') state.rival = Math.min(RIVALS.length - 1, state.rival + 1);
    if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') state.rival = Math.max(0, state.rival - 1);
    state.message = `Next opponent: ${rival().name} — ${rival().title}.`;
  }
  if (state.phase === 'menu' && e.key === 'Enter') newMatch();
  else if (state.phase === 'over' && e.key === 'Enter') newMatch(true);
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
  drawSheet(ctx, t);
  drawBrushTrail(ctx, state.brushTrail);

  // The defending skip stands by the house pointing the line; the deliverer
  // crouches in the hack while a shot is being lined up.
  const inPlay = ['aim', 'aiThink', 'sliding'].includes(state.phase);
  if (inPlay) {
    const skipTeam = state.turn === 0 ? 1 : 0;
    drawSkip(ctx, skipTeam, skipTeam === 1 ? `${rival().short} · SKIP` : 'YOUR SKIP', t);
  }
  if (state.phase === 'aim' || state.phase === 'aiThink') drawDeliverer(ctx, state.turn);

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
    drawSweepers(ctx, state.delivered, t);
  }

  if (state.phase === 'aim') drawShotCallPanel(ctx, state);
  if (inPlay) drawRivalCard(ctx, state);
  drawEventBanner(ctx, state, t);
  drawScoreboard(ctx, state);
  drawControls(ctx, state, aim);
  state.bannerButton = null;
  state.menuRects = null;

  if (state.phase === 'menu') {
    state.menuRects = drawMenu(ctx, state);
    state.bannerButton = state.menuRects.button;
  } else if (state.phase === 'endSummary') {
    const r = state.lastEnd;
    state.bannerButton = drawBanner(ctx, `End ${state.end} complete`, [
      r.team < 0 ? 'Blank end — no score.' : `${teamName(r.team)} scores ${r.points}.`,
      `Match score: YOU ${state.score[0]} — ${state.score[1]} ${rival().short}`,
      `Hammer for end ${state.end + 1}: ${teamName(state.hammer)}`,
    ], `END ${state.end + 1}`);
  } else if (state.phase === 'over') {
    const won = state.score[0] > state.score[1];
    const tied = state.score[0] === state.score[1];
    const next = RIVALS[state.rival + 1];
    state.bannerButton = drawBanner(ctx,
      tied ? 'Honours even' : won ? `You beat ${rival().name}!` : `${rival().name} takes it`, [
        `Final score: YOU ${state.score[0]} — ${state.score[1]} ${rival().short}`,
        ...state.endScores.map((row, i) => `End ${i + 1}:  ${row[0]} — ${row[1]}`),
        won && next ? `Ladder climbed — next skip: ${next.name}.`
          : won ? 'Top of the ladder — bonspiel champion!'
            : `Rival ${state.rival + 1} of ${RIVALS.length} holds the sheet.`,
      ], won && next ? `FACE ${next.short}` : 'PLAY AGAIN');
  }
}

// ------------------------------------------------- staged screenshot scenes
// ?shot=start|aim|play|end renders a fixed, complete-looking moment so
// screenshots always show the sheet from above, both teams' stones, a brush
// trail, the end, the hammer and the score. Normal play ignores it.

function stageShot(kind) {
  const place = (team, x, y, angle) => {
    const s = makeStone(team, x, y); s.angle = angle; state.stones.push(s); return s;
  };
  state.hammer = 0;
  state.rival = 1;                       // facing Old Fenwick, mid-ladder
  if (kind === 'start') {
    // Menu over the dressed sheet: ladder and shot calls up front, stones
    // in the house and a brush trail visible around the panel, 0-0, end 1.
    state.phase = 'menu';
    state.end = 1;
    state.score = [0, 0];
    state.endScores = [];
    state.thrown = [0, 0];
    place(0, SHEET.houseX + 72, SHEET.centerY - 44, 0.4);
    place(1, SHEET.houseX + 96, SHEET.centerY + 52, 2.4);
    place(0, 150, SHEET.centerY, 0.5);   // stone in the hack
    place(1, 1086, SHEET.centerY + 218, 4.2);
    place(0, 700, SHEET.centerY + 232, 1.1);
    state.brushTrail = trailPoints(96, SHEET.centerY + 230, 560, SHEET.centerY + 216);
    state.message = 'Welcome to the Lantern Bonspiel.';
  } else if (kind === 'aim') {
    // End 3, 2-2: Fenwick sits shot on the button, the TAKEOUT call is lit
    // in the shot-call panel and the guide runs at his stone, HIT weight.
    state.phase = 'aim';
    state.turn = 0;
    state.end = 3;
    state.score = [2, 2];
    state.endScores = [[2, 0], [0, 2]];
    state.thrown = [4, 4];
    place(1, SHEET.houseX - 8, SHEET.centerY - 6, 2.4);      // Fenwick shot stone
    place(0, SHEET.houseX + 52, SHEET.centerY + 34, 0.9);
    place(1, SHEET.houseX - 64, SHEET.centerY + 58, 5.0);
    place(0, SHEET.houseX + 84, SHEET.centerY - 66, 2.8);
    place(0, SHEET.houseX - 118, SHEET.centerY - 88, 3.3);   // corner guard
    place(1, 862, SHEET.centerY + 66, 4.2);                  // centre guard, off the takeout line
    place(0, 918, SHEET.centerY + 96, 1.7);
    place(1, SHEET.houseX + 30, SHEET.centerY + 118, 1.1);
    state.brushTrail = trailPoints(430, SHEET.centerY + 120, 820, SHEET.centerY + 84);
    state.banner = { text: 'FENWICK COUNTS 1', until: 9999 };
    aim.spin = 0.8;
    applyShotCall(3);                                        // TAKEOUT
  } else if (kind === 'play') {
    // Late in end 4: a crowded house, guards out front, and the player's
    // fifth stone sliding in under the sweepers with the score at 3-2.
    state.phase = 'sliding';
    state.turn = 0;
    state.end = 4;
    state.score = [3, 2];
    state.endScores = [[2, 0], [0, 2], [1, 0]];
    place(0, SHEET.houseX + 6, SHEET.centerY, 0.4);          // sitting on the button
    place(1, SHEET.houseX - 30, SHEET.centerY - 34, 2.4);    // rival biting the 4ft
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
    // Match won 5-2 against Fenwick: the ladder-climb result banner.
    state.end = 4;
    state.endScores = [[2, 0], [0, 2], [1, 0], [2, 0]];
    state.score = [5, 2];
    state.matchWon = true;
    state.phase = 'over';
    place(0, SHEET.houseX - 12, SHEET.centerY + 14, 0.3);
    place(0, SHEET.houseX + 44, SHEET.centerY - 30, 2.8);
    place(1, SHEET.houseX - 74, SHEET.centerY - 58, 5.4);
    place(1, 866, SHEET.centerY + 18, 1.1);
    place(0, SHEET.houseX + 96, SHEET.centerY + 66, 4.0);
    place(1, SHEET.houseX - 40, SHEET.centerY + 96, 3.7);
    state.thrown = [MATCH.stonesPerEnd, MATCH.stonesPerEnd];
    state.brushTrail = trailPoints(140, SHEET.centerY + 228, 660, SHEET.centerY + 208);
    state.message = 'You score 2 in end 4 and take the match.';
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
