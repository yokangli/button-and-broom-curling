// render.js — all drawing: the pebbled sheet and house from above, stones with
// handles and shadows, brush trails left by sweeping, the aim guide, and the
// scoreboard (end, hammer, stones remaining, score). No images, no fonts from
// the network: everything is canvas paths and system fonts.

import { VIEW, SHEET, STONE_RADIUS, TEAMS, MATCH } from './config.js';
import { inHouse, distToButton } from './physics.js';

// Deterministic pebble texture so the ice looks the same every frame.
const pebbles = (() => {
  let seed = 1234567;
  const rand = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  return Array.from({ length: 2600 }, () => ({
    x: SHEET.left + rand() * (SHEET.right - SHEET.left),
    y: SHEET.top + rand() * (SHEET.bottom - SHEET.top),
    r: 0.7 + rand() * 1.6, a: 0.05 + rand() * 0.13,
  }));
})();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawSheet(ctx) {
  // Surround: dark boards around the ice.
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  bg.addColorStop(0, '#12283f'); bg.addColorStop(1, '#0a1826');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Ice with a soft lengthwise sheen.
  const ice = ctx.createLinearGradient(SHEET.left, 0, SHEET.right, 0);
  ice.addColorStop(0, '#dceef7'); ice.addColorStop(0.55, '#eef7fc'); ice.addColorStop(1, '#d7e9f4');
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 14);
  ctx.fillStyle = ice; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = '#ffffff';
  for (const p of pebbles) { ctx.globalAlpha = p.a; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;

  // House: 12ft blue, 8ft white, 4ft red, button white.
  const ringColors = ['#2e6fb7', '#f4f9fc', '#c62f3b'];
  SHEET.rings.forEach((r, i) => {
    ctx.beginPath(); ctx.arc(SHEET.houseX, SHEET.centerY, r, 0, 7);
    ctx.fillStyle = ringColors[i]; ctx.fill();
  });
  ctx.beginPath(); ctx.arc(SHEET.houseX, SHEET.centerY, SHEET.buttonRadius, 0, 7);
  ctx.fillStyle = '#f4f9fc'; ctx.fill();
  ctx.beginPath(); ctx.arc(SHEET.houseX, SHEET.centerY, 4, 0, 7);
  ctx.fillStyle = '#20303f'; ctx.fill();

  // Lines: centre, tee, hog, back, hack.
  ctx.strokeStyle = 'rgba(32,58,84,.55)'; ctx.lineWidth = 2;
  line(ctx, SHEET.left, SHEET.centerY, SHEET.right, SHEET.centerY);
  line(ctx, SHEET.houseX, SHEET.top, SHEET.houseX, SHEET.bottom);
  ctx.strokeStyle = '#c62f3b'; ctx.lineWidth = 5;
  line(ctx, SHEET.hogX, SHEET.top, SHEET.hogX, SHEET.bottom);
  ctx.strokeStyle = 'rgba(32,58,84,.7)'; ctx.lineWidth = 3;
  line(ctx, SHEET.backX, SHEET.top, SHEET.backX, SHEET.bottom);
  // Hack footholds.
  ctx.fillStyle = '#20303f';
  roundRect(ctx, SHEET.hackX - 26, SHEET.centerY - 34, 34, 12, 5); ctx.fill();
  roundRect(ctx, SHEET.hackX - 26, SHEET.centerY + 22, 34, 12, 5); ctx.fill();
  ctx.restore();

  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 14);
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; ctx.stroke();
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

/** Polished brush trail: a bright swept lane with bristle streaks across it. */
export function drawBrushTrail(ctx, trail) {
  if (trail.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 30;
  path(ctx, trail); ctx.stroke();
  ctx.strokeStyle = 'rgba(140,190,225,.45)'; ctx.lineWidth = 30;
  ctx.setLineDash([3, 7]); path(ctx, trail); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 3;
  path(ctx, trail); ctx.stroke();
  ctx.restore();
}

function path(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (const p of pts.slice(1)) ctx.lineTo(p.x, p.y);
}

/** One curling stone from above: granite body, coloured handle, soft shadow. */
export function drawStone(ctx, s, highlight = false) {
  const team = TEAMS[s.team];
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.beginPath(); ctx.ellipse(4, 6, STONE_RADIUS, STONE_RADIUS * 0.92, 0, 0, 7);
  ctx.fillStyle = 'rgba(20,40,60,.28)'; ctx.fill();
  const body = ctx.createRadialGradient(-8, -9, 4, 0, 0, STONE_RADIUS);
  body.addColorStop(0, '#f2f4f6'); body.addColorStop(0.65, '#c9d2da'); body.addColorStop(1, '#8fa0ae');
  ctx.beginPath(); ctx.arc(0, 0, STONE_RADIUS, 0, 7);
  ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = 'rgba(40,60,80,.45)'; ctx.lineWidth = 1.5; ctx.stroke();
  // Running band and speckled granite.
  ctx.beginPath(); ctx.arc(0, 0, STONE_RADIUS - 5, 0, 7);
  ctx.strokeStyle = 'rgba(90,110,130,.5)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = 'rgba(70,90,110,.35)';
  for (let i = 0; i < 9; i++) {
    const a = s.angle + i * 2.4, r = 7 + (i % 3) * 5;
    ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 1.4, 0, 7); ctx.fill();
  }
  // Handle: coloured grip bar that rotates with the stone.
  ctx.rotate(s.angle);
  roundRect(ctx, -15, -6, 30, 12, 6);
  const grip = ctx.createLinearGradient(0, -6, 0, 6);
  grip.addColorStop(0, team.light); grip.addColorStop(0.5, team.color); grip.addColorStop(1, team.dark);
  ctx.fillStyle = grip; ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, 7); ctx.fillStyle = '#e8edf1'; ctx.fill();
  ctx.restore();
  if (highlight) {
    ctx.beginPath(); ctx.arc(s.x, s.y, STONE_RADIUS + 6, 0, 7);
    ctx.strokeStyle = 'rgba(255,214,64,.95)'; ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]); ctx.stroke(); ctx.setLineDash([]);
  }
}

/** Two sweepers' brushes working the ice just ahead of a moving stone. */
export function drawBrushes(ctx, stone, t) {
  const v = Math.hypot(stone.vx, stone.vy);
  if (v < 5) return;
  const ux = stone.vx / v, uy = stone.vy / v;
  for (const side of [-1, 1]) {
    const wobble = Math.sin(t * 26 + side * 2.1) * 9;
    const bx = stone.x + ux * 40 - uy * (side * 20 + wobble);
    const by = stone.y + uy * 40 + ux * (side * 20 + wobble);
    ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.atan2(uy, ux));
    ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 4;
    line(ctx, 0, 0, 52, side * 26);                       // shaft
    roundRect(ctx, -16, -7, 32, 14, 4);                   // brush head
    ctx.fillStyle = TEAMS[stone.team].color; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    for (let i = -12; i <= 12; i += 6) ctx.fillRect(i, 7, 2.5, 5); // bristles
    ctx.restore();
  }
}

/** Dotted predicted path while aiming, ending in a ghost stone. */
export function drawAimGuide(ctx, pathPts, team) {
  ctx.save();
  ctx.fillStyle = TEAMS[team].color;
  pathPts.forEach((p, i) => {
    if (i % 2) return;
    ctx.globalAlpha = 0.75 * (1 - i / pathPts.length) + 0.15;
    ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, 7); ctx.fill();
  });
  ctx.globalAlpha = 0.4;
  const end = pathPts[pathPts.length - 1];
  if (end) { ctx.beginPath(); ctx.arc(end.x, end.y, STONE_RADIUS, 0, 7); ctx.fill(); }
  ctx.restore();
}

function hammerIcon(ctx, x, y) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.6);
  ctx.fillStyle = '#8a5a2b'; ctx.fillRect(-2.5, -2, 5, 20);
  ctx.fillStyle = '#d8dee5'; roundRect(ctx, -11, -11, 22, 10, 3); ctx.fill();
  ctx.restore();
}

/** Top scoreboard: title, end, hammer, stones left, score by end and total. */
export function drawScoreboard(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,24,38,.88)';
  roundRect(ctx, 36, 18, VIEW.width - 72, 84, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.stroke();

  ctx.fillStyle = '#f4f9fc';
  ctx.font = '700 27px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('Button & Broom', 58, 56);
  ctx.font = '600 14px system-ui, sans-serif'; ctx.fillStyle = '#9fc3dd';
  ctx.fillText('CURLING CLUB · YOU vs GRANITE AI', 58, 80);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd640'; ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(`END ${Math.min(state.end, MATCH.ends)} / ${MATCH.ends}`, 442, 58);
  ctx.font = '600 14px system-ui, sans-serif'; ctx.fillStyle = '#9fc3dd';
  const hammerText = state.phase === 'over' ? 'MATCH RESULT'
    : state.hammer === 0 ? 'YOU HAVE HAMMER' : 'GRANITE AI HAS HAMMER';
  ctx.fillText(hammerText, 442, 82);
  // Hammer icon sits just left of the hammer line, clear of the score grid.
  hammerIcon(ctx, 442 - ctx.measureText(hammerText).width / 2 - 22, 74);

  // Score grid: one column per end plus total.
  const gx = 706, colW = 58;
  ctx.font = '700 13px system-ui, sans-serif'; ctx.fillStyle = '#9fc3dd';
  for (let e = 0; e < MATCH.ends; e++) ctx.fillText(String(e + 1), gx + e * colW, 40);
  ctx.fillText('TOTAL', gx + MATCH.ends * colW + 14, 40);
  TEAMS.forEach((team, t) => {
    const y = 64 + t * 26;
    ctx.textAlign = 'right'; ctx.fillStyle = team.color;
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText(team.name, gx - 30, y);
    ctx.textAlign = 'center'; ctx.fillStyle = '#f4f9fc'; ctx.font = '700 19px system-ui, sans-serif';
    for (let e = 0; e < MATCH.ends; e++) {
      const v = state.endScores[e]?.[t];
      ctx.globalAlpha = v === undefined ? 0.35 : 1;
      ctx.fillText(v === undefined ? '·' : String(v), gx + e * colW, y);
    }
    ctx.globalAlpha = 1; ctx.fillStyle = '#ffd640'; ctx.font = '800 23px system-ui, sans-serif';
    ctx.fillText(String(state.score[t]), gx + MATCH.ends * colW + 14, y);
    // Stones remaining as pips.
    for (let i = 0; i < MATCH.stonesPerEnd - state.thrown[t]; i++) {
      ctx.beginPath(); ctx.arc(1086 + i * 23, y - 6, 8, 0, 7);
      ctx.fillStyle = team.color; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1.5; ctx.stroke();
    }
  });
  ctx.restore();
}

/** Bottom control strip: weight meter, curl selector and the current message. */
export function drawControls(ctx, state, aim) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,24,38,.88)';
  roundRect(ctx, 36, 656, VIEW.width - 72, 52, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.stroke();

  ctx.textAlign = 'left'; ctx.fillStyle = '#f4f9fc';
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText(state.message, 58, 689);

  if (state.phase === 'aim') {
    // Weight meter with draw / take-out landmarks.
    const mx = 700, mw = 300;
    ctx.font = '700 12px system-ui, sans-serif'; ctx.fillStyle = '#9fc3dd';
    ctx.fillText('WEIGHT  (wheel / W S)', mx, 672);
    roundRect(ctx, mx, 678, mw, 14, 7); ctx.fillStyle = '#22384f'; ctx.fill();
    const grad = ctx.createLinearGradient(mx, 0, mx + mw, 0);
    grad.addColorStop(0, '#57b6e8'); grad.addColorStop(0.62, '#ffd640'); grad.addColorStop(1, '#e85d4f');
    roundRect(ctx, mx, 678, mw * aim.weight / 100, 14, 7); ctx.fillStyle = grad; ctx.fill();
    ctx.fillStyle = '#dceef7'; ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillText('draw', mx + mw * 0.52, 672);
    ctx.fillText('take-out', mx + mw * 0.86, 672);
    // Curl selector.
    ctx.font = '700 12px system-ui, sans-serif'; ctx.fillStyle = '#9fc3dd';
    ctx.fillText('CURL  (A D)', 1040, 672);
    ctx.font = '800 20px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = aim.spin < 0 ? '#ffd640' : '#5b7a94';
    ctx.fillText('↺', 1058, 694);
    ctx.fillStyle = aim.spin > 0 ? '#ffd640' : '#5b7a94';
    ctx.fillText('↻', 1106, 694);
    ctx.fillStyle = '#f4f9fc'; ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText('CLICK: DELIVER', 1186, 689);
  } else if (state.phase === 'sliding' && state.turn === 0) {
    ctx.textAlign = 'right'; ctx.fillStyle = state.sweeping ? '#ffd640' : '#9fc3dd';
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillText(state.sweeping ? 'SWEEPING! farther + straighter' : 'HOLD SPACE / MOUSE TO SWEEP', 1222, 689);
  }
  ctx.restore();
}

/** Centre banner for end results, the match result and the title screen. */
export function drawBanner(ctx, title, lines, button) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,18,30,.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 640, h = 120 + lines.length * 34 + (button ? 76 : 0);
  const x = (VIEW.width - w) / 2, y = (VIEW.height - h) / 2;
  roundRect(ctx, x, y, w, h, 18);
  ctx.fillStyle = 'rgba(13,30,48,.96)'; ctx.fill();
  ctx.strokeStyle = '#ffd640'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd640'; ctx.font = '700 42px Georgia, serif';
  ctx.fillText(title, VIEW.width / 2, y + 66);
  ctx.fillStyle = '#e6f2fa'; ctx.font = '500 20px system-ui, sans-serif';
  lines.forEach((text, i) => ctx.fillText(text, VIEW.width / 2, y + 112 + i * 34));
  if (button) {
    const bw = 280, bh = 52, bx = (VIEW.width - bw) / 2, by = y + h - 72;
    roundRect(ctx, bx, by, bw, bh, 12);
    ctx.fillStyle = '#c62f3b'; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '800 21px system-ui, sans-serif';
    ctx.fillText(button, VIEW.width / 2, by + 34);
    ctx.restore();
    return { x: bx, y: by, w: bw, h: bh };
  }
  ctx.restore();
  return null;
}

/** Shot-stone marker: ring the stone that is currently counting first. */
export function shotStone(stones) {
  const inPlay = stones.filter((s) => inHouse(s));
  if (!inPlay.length) return null;
  return inPlay.sort((a, b) => distToButton(a) - distToButton(b))[0];
}
