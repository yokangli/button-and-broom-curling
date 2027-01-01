// render.js — all drawing for Button & Broom: the Lantern Bonspiel sheet from
// above (labelled lines and rings, bunting, lanterns, crowd, house glow),
// stones, sweepers and the skip as stylised figures, brush trails, the aim
// guide, scoreboard, shot-call panel, rival card, weight-zone meter, event
// banners and the menu. No images, no network fonts: canvas paths and
// system fonts only.

import { VIEW, SHEET, STONE_RADIUS, TEAMS, MATCH, RIVALS, SHOT_CALLS, WEIGHT_ZONES } from './config.js';
import { inHouse, distToButton } from './physics.js';

// Deterministic decoration so the ice looks the same every frame.
const seeded = (seed) => () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const pebbles = (() => {
  const rand = seeded(1234567);
  return Array.from({ length: 2600 }, () => ({
    x: SHEET.left + rand() * (SHEET.right - SHEET.left),
    y: SHEET.top + rand() * (SHEET.bottom - SHEET.top),
    r: 0.7 + rand() * 1.6, a: 0.05 + rand() * 0.13,
  }));
})();
const snowflakes = (() => {
  const rand = seeded(987654);
  return Array.from({ length: 30 }, () => ({
    x: SHEET.left + 30 + rand() * (SHEET.right - SHEET.left - 60),
    y: SHEET.top + 26 + rand() * (SHEET.bottom - SHEET.top - 52),
    r: 5 + rand() * 7, a: 0.10 + rand() * 0.16,
  }));
})();
const crowd = (() => {
  const rand = seeded(424242);
  const palette = ['#e85d4f', '#ffd640', '#57b6e8', '#5fc98a', '#f2a7ad', '#cdbdf2', '#f4f9fc'];
  return Array.from({ length: 150 }, (_, i) => ({
    x: 52 + (i % 75) * 15.8 + rand() * 5,
    row: Math.floor(i / 75),
    c: palette[Math.floor(rand() * palette.length)],
    bob: rand() * Math.PI * 2,
  }));
})();
const FESTIVAL = ['#c62f3b', '#e9a13b', '#2e6fb7', '#3f9e8f', '#ffd640'];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

function label(ctx, text, x, y, { size = 15, color = 'rgba(32,58,84,.75)', rotate = 0, align = 'center' } = {}) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rotate);
  ctx.font = `800 ${size}px system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(244,249,252,.75)';
  ctx.strokeText(text, 0, 0);
  ctx.fillStyle = color; ctx.fillText(text, 0, 0);
  ctx.restore();
}

/** One hanging lantern with a warm glow, swaying a touch with time. */
function lantern(ctx, x, y, color, t, phase) {
  const sway = Math.sin(t * 1.3 + phase) * 2.5;
  ctx.save(); ctx.translate(x + sway, y);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 44);
  glow.addColorStop(0, 'rgba(255,196,86,.5)'); glow.addColorStop(1, 'rgba(255,196,86,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 44, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(244,249,252,.5)'; ctx.lineWidth = 1.5;
  line(ctx, -sway, -34, 0, -15);
  const body = ctx.createRadialGradient(-4, -5, 3, 0, 0, 17);
  body.addColorStop(0, '#ffe9b0'); body.addColorStop(0.45, color); body.addColorStop(1, 'rgba(90,30,20,.9)');
  ctx.beginPath(); ctx.ellipse(0, 0, 12.5, 15, 0, 0, 7);
  ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = 'rgba(60,25,15,.45)'; ctx.lineWidth = 1;
  for (const k of [-0.62, -0.3, 0, 0.3, 0.62]) {
    ctx.beginPath(); ctx.ellipse(0, 0, Math.max(1.5, 12.5 * Math.abs(k)), 15, 0, 0, 7); ctx.stroke();
  }
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(-6, -18, 12, 4); ctx.fillRect(-6, 14, 12, 4);
  ctx.strokeStyle = '#ffd640'; ctx.lineWidth = 2;
  line(ctx, 0, 18, 0, 27);
  ctx.restore();
}

/** Bunting: two sagging strings of festival triangles across the sheet top. */
function bunting(ctx, t) {
  ctx.save();
  for (const [x1, x2, sag] of [[SHEET.left + 6, 640, 30], [640, SHEET.right - 6, 30]]) {
    ctx.strokeStyle = 'rgba(32,58,84,.55)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const k = i / 24, x = x1 + (x2 - x1) * k;
      const y = SHEET.top + 2 + Math.sin(k * Math.PI) * sag;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
    const n = 13;
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n, x = x1 + (x2 - x1) * k;
      const y = SHEET.top + 2 + Math.sin(k * Math.PI) * sag;
      const flutter = Math.sin(t * 2.2 + i * 1.7) * 2;
      ctx.beginPath();
      ctx.moveTo(x - 13, y); ctx.lineTo(x + 13, y); ctx.lineTo(x + flutter, y + 24);
      ctx.closePath();
      ctx.fillStyle = FESTIVAL[i % FESTIVAL.length];
      ctx.globalAlpha = 0.92; ctx.fill(); ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}

export function drawSheet(ctx, t = 0) {
  // Surround: dark boards around the ice.
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  bg.addColorStop(0, '#12283f'); bg.addColorStop(1, '#0a1826');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Crowd dots in the stands above and below the sheet.
  for (const p of crowd) {
    const y = p.row === 0 ? 109 + Math.sin(t * 2 + p.bob) * 0.8 : 651.5;
    ctx.beginPath(); ctx.arc(p.x, y, 3.4, 0, 7);
    ctx.fillStyle = p.c; ctx.globalAlpha = 0.85; ctx.fill(); ctx.globalAlpha = 1;
  }
  // Lanterns down both sides of the rink.
  [168, 298, 428, 558].forEach((y, i) => {
    lantern(ctx, 19, y, FESTIVAL[i % FESTIVAL.length], t, i * 1.4);
    lantern(ctx, VIEW.width - 19, y + 34, FESTIVAL[(i + 2) % FESTIVAL.length], t, i * 1.9 + 1);
  });

  // Ice with a soft lengthwise sheen.
  const ice = ctx.createLinearGradient(SHEET.left, 0, SHEET.right, 0);
  ice.addColorStop(0, '#dceef7'); ice.addColorStop(0.55, '#eef7fc'); ice.addColorStop(1, '#d7e9f4');
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 14);
  ctx.fillStyle = ice; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = '#ffffff';
  for (const p of pebbles) { ctx.globalAlpha = p.a; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
  // Diagonal reflection streaks and faint snowflakes in the ice.
  ctx.fillStyle = 'rgba(255,255,255,.10)';
  for (const [x, w] of [[210, 130], [560, 90], [900, 150]]) {
    ctx.beginPath();
    ctx.moveTo(x, SHEET.bottom); ctx.lineTo(x + w, SHEET.bottom);
    ctx.lineTo(x + w + 190, SHEET.top); ctx.lineTo(x + 190, SHEET.top);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
  for (const f of snowflakes) {
    ctx.globalAlpha = f.a;
    for (let a = 0; a < 3; a++) {
      const dx = Math.cos(a * Math.PI / 3) * f.r, dy = Math.sin(a * Math.PI / 3) * f.r;
      line(ctx, f.x - dx, f.y - dy, f.x + dx, f.y + dy);
    }
  }
  ctx.globalAlpha = 1;

  // Warm lantern glow pooling around the house.
  const glow = ctx.createRadialGradient(SHEET.houseX, SHEET.centerY, 30, SHEET.houseX, SHEET.centerY, 235);
  glow.addColorStop(0, 'rgba(255,190,80,.30)'); glow.addColorStop(1, 'rgba(255,190,80,0)');
  ctx.fillStyle = glow; ctx.fillRect(SHEET.houseX - 240, SHEET.top, 480, SHEET.bottom - SHEET.top);

  // House: 12ft blue, 8ft white, 4ft red, button white, each ring outlined.
  const ringColors = ['#2e6fb7', '#f4f9fc', '#c62f3b'];
  SHEET.rings.forEach((r, i) => {
    ctx.beginPath(); ctx.arc(SHEET.houseX, SHEET.centerY, r, 0, 7);
    ctx.fillStyle = ringColors[i]; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 2; ctx.stroke();
  });
  ctx.beginPath(); ctx.arc(SHEET.houseX, SHEET.centerY, SHEET.buttonRadius, 0, 7);
  ctx.fillStyle = '#f4f9fc'; ctx.fill();
  ctx.strokeStyle = 'rgba(32,58,84,.4)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.beginPath(); ctx.arc(SHEET.houseX, SHEET.centerY, 4, 0, 7);
  ctx.fillStyle = '#20303f'; ctx.fill();
  label(ctx, 'BUTTON', SHEET.houseX, SHEET.centerY + 34, { size: 11, color: 'rgba(255,255,255,.95)' });

  // Lines: centre, tee, hog, back, hack — each named on the ice.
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

  label(ctx, 'HOG LINE', SHEET.hogX - 16, SHEET.centerY - 128, { rotate: -Math.PI / 2, color: 'rgba(198,47,59,.85)' });
  label(ctx, 'TEE LINE', SHEET.houseX, SHEET.top + 104, { size: 14 });
  label(ctx, 'BACK LINE', SHEET.backX + 17, SHEET.centerY + 118, { rotate: -Math.PI / 2 });
  label(ctx, 'HACK', SHEET.hackX - 9, SHEET.centerY + 62, { size: 14 });
  label(ctx, 'CENTRE LINE', 356, SHEET.centerY - 16, { size: 12, color: 'rgba(32,58,84,.5)' });
  // Ring diameters painted on the rings themselves.
  label(ctx, '12 FT', SHEET.houseX, SHEET.centerY - 126, { size: 16, color: '#ffffff' });
  label(ctx, '8 FT', SHEET.houseX - 52, SHEET.centerY - 88, { size: 15, color: 'rgba(32,58,84,.8)' });
  label(ctx, '4 FT', SHEET.houseX + 33, SHEET.centerY - 33, { size: 13, color: '#ffffff' });

  bunting(ctx, t);
  ctx.restore();

  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 14);
  ctx.strokeStyle = 'rgba(63,158,143,.8)'; ctx.lineWidth = 4; ctx.stroke();
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 14);
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5; ctx.stroke();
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
  const R = STONE_RADIUS + 1.5;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.beginPath(); ctx.ellipse(4, 6, R, R * 0.92, 0, 0, 7);
  ctx.fillStyle = 'rgba(20,40,60,.28)'; ctx.fill();
  const body = ctx.createRadialGradient(-8, -9, 4, 0, 0, R);
  body.addColorStop(0, '#f7fafc'); body.addColorStop(0.65, '#c9d2da'); body.addColorStop(1, '#8598a8');
  ctx.beginPath(); ctx.arc(0, 0, R, 0, 7);
  ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = 'rgba(40,60,80,.5)'; ctx.lineWidth = 1.5; ctx.stroke();
  // Running band, speckled granite and a polished highlight.
  ctx.beginPath(); ctx.arc(0, 0, R - 5, 0, 7);
  ctx.strokeStyle = 'rgba(90,110,130,.5)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = 'rgba(70,90,110,.35)';
  for (let i = 0; i < 9; i++) {
    const a = s.angle + i * 2.4, r = 7 + (i % 3) * 5;
    ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 1.4, 0, 7); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(0, 0, R - 2.5, Math.PI * 1.05, Math.PI * 1.55);
  ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.stroke();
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
    ctx.beginPath(); ctx.arc(s.x, s.y, R + 6, 0, 7);
    ctx.strokeStyle = 'rgba(255,214,64,.95)'; ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]); ctx.stroke(); ctx.setLineDash([]);
  }
}

// ------------------------------------------------------------- the people
// Stylised upright figures in team kit: cap, head, jacket with a chest
// stripe, trousers and shoes. `face` is +1 (looking right) or -1 (left);
// arms reach to `hands` (local points) so brushes and pointing line up.

function drawPerson(ctx, x, y, face, kit, { hands = [], lean = 0, crouch = 0, bob = 0 } = {}) {
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.beginPath(); ctx.ellipse(0, 30, 20, 6, 0, 0, 7);
  ctx.fillStyle = 'rgba(20,40,60,.25)'; ctx.fill();
  ctx.scale(face, 1);
  ctx.lineCap = 'round';
  // Legs mid-stride (or one knee down when delivering).
  ctx.strokeStyle = '#2b3a4a'; ctx.lineWidth = 9;
  if (crouch) {
    line(ctx, -2, 8, -14, 22); line(ctx, -14, 22, -20, 28);
    line(ctx, 2, 8, 14, 16); line(ctx, 14, 16, 16, 28);
  } else {
    line(ctx, -2, 8, -11, 27);
    line(ctx, 3, 8, 12, 26);
  }
  ctx.fillStyle = '#16222e';
  ctx.beginPath(); ctx.ellipse(crouch ? -20 : -12, 29, 8, 3.5, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(crouch ? 17 : 13, 28, 8, 3.5, 0, 0, 7); ctx.fill();
  // Torso leaning into the work, team jacket with a white chest stripe.
  ctx.save();
  ctx.translate(0, crouch * 7); ctx.rotate(lean);
  const jacket = ctx.createLinearGradient(0, -18, 0, 14);
  jacket.addColorStop(0, kit.light); jacket.addColorStop(0.4, kit.color); jacket.addColorStop(1, kit.dark);
  roundRect(ctx, -11, -18, 22, 30, 9);
  ctx.fillStyle = jacket; ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.fillRect(-11, -4, 22, 5);
  // Arms in jacket sleeves to the hand targets, skin hands.
  ctx.strokeStyle = kit.dark; ctx.lineWidth = 7.5;
  for (const h of hands) line(ctx, 4, -11, h.x, h.y);
  ctx.fillStyle = '#f2c49b';
  for (const h of hands) { ctx.beginPath(); ctx.arc(h.x, h.y, 4.2, 0, 7); ctx.fill(); }
  // Head with a team cap.
  ctx.beginPath(); ctx.arc(3, -27, 9.5, 0, 7);
  ctx.fillStyle = '#f2c49b'; ctx.fill();
  ctx.beginPath(); ctx.arc(3, -28.5, 9.5, Math.PI, 0); ctx.closePath();
  ctx.fillStyle = kit.dark; ctx.fill();
  roundRect(ctx, 8, -30, 11, 4, 2); ctx.fill();
  ctx.restore();
  ctx.restore();
}

function brushHead(ctx, x, y, angle, kit) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.beginPath(); ctx.ellipse(2, 5, 17, 6, 0, 0, 7);
  ctx.fillStyle = 'rgba(20,40,60,.22)'; ctx.fill();
  roundRect(ctx, -17, -7, 34, 14, 5);
  const pad = ctx.createLinearGradient(0, -7, 0, 7);
  pad.addColorStop(0, kit.light); pad.addColorStop(1, kit.dark);
  ctx.fillStyle = pad; ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  for (let i = -13; i <= 13; i += 4.5) ctx.fillRect(i, 7, 2.4, 5);
  ctx.restore();
}

/**
 * The two sweepers working either side of a moving stone: bodies in team
 * kit, brushes angled in to scrub the ice directly in front of the stone,
 * with ice spray kicking up off the pads.
 */
export function drawSweepers(ctx, stone, t) {
  const v = Math.hypot(stone.vx, stone.vy);
  if (v < 5) return;
  const ux = stone.vx / v, uy = stone.vy / v;
  const px = -uy, py = ux;
  const kit = TEAMS[stone.team];
  for (const side of [-1, 1]) {
    const wobble = Math.sin(t * 22 + side * 2.4) * 7;
    const headX = stone.x + ux * 44 + px * (side * 15 + wobble);
    const headY = stone.y + uy * 44 + py * (side * 15 + wobble);
    const bodyX = stone.x + ux * 4 + px * side * 52;
    const bodyY = stone.y + uy * 4 + py * side * 52;
    // Shaft from brush head back to the sweeper's hands.
    const gripX = headX - ux * 34 + px * side * 10;
    const gripY = headY - uy * 34 + py * side * 10;
    ctx.save();
    ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
    line(ctx, headX, headY, gripX + (bodyX - gripX) * 0.35, gripY + (bodyY - gripY) * 0.35);
    // Ice spray off the pad.
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i < 6; i++) {
      const k = ((t * 3 + i * 0.37 + side) % 1);
      ctx.globalAlpha = 0.8 * (1 - k);
      ctx.beginPath();
      ctx.arc(headX - ux * k * 30 + px * (side * 8 + Math.sin(i * 7) * 6),
        headY - uy * k * 30 + py * (side * 8 + Math.cos(i * 5) * 6), 2.2, 0, 7);
      ctx.fill();
    }
    ctx.restore();
    const face = ux >= 0 ? 1 : -1;
    const hand = { x: face * (gripX - bodyX), y: gripY - bodyY + 8 };
    drawPerson(ctx, bodyX, bodyY, face, kit, {
      hands: [hand, { x: hand.x - 7, y: hand.y + 7 }],
      lean: 0.28, bob: Math.abs(Math.sin(t * 11 + side)) * -2.5,
    });
    brushHead(ctx, headX, headY, Math.atan2(uy, ux), kit);
  }
}

/** The defending skip by the house, broom planted, pointing the line. */
export function drawSkip(ctx, team, name, t) {
  const x = 1156, y = 552;
  const kit = TEAMS[team];
  // Dotted sight line from the skip's hand to the button.
  ctx.save();
  ctx.strokeStyle = 'rgba(32,58,84,.4)'; ctx.lineWidth = 2; ctx.setLineDash([2, 7]);
  line(ctx, x - 34, y - 34, SHEET.houseX + 8, SHEET.centerY + 10);
  ctx.restore();
  // Planted broom beside the skip.
  ctx.save();
  ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  line(ctx, x + 20, y - 26, x + 24, y + 26);
  ctx.restore();
  brushHead(ctx, x + 25, y + 30, 0.15, kit);
  drawPerson(ctx, x, y, -1, kit, {
    hands: [{ x: 34, y: -26 + Math.sin(t * 2) * 2 }, { x: -19, y: 2 }],
    lean: 0.06,
  });
  // Name tag.
  ctx.save();
  ctx.font = '800 12px system-ui, sans-serif'; ctx.textAlign = 'center';
  const w = ctx.measureText(name).width + 18;
  roundRect(ctx, x - w / 2, y - 66, w, 20, 10);
  ctx.fillStyle = 'rgba(10,24,38,.85)'; ctx.fill();
  ctx.strokeStyle = kit.color; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#f4f9fc'; ctx.fillText(name, x, y - 52);
  ctx.restore();
}

/** The deliverer crouched in the hack, stone in hand, ready to slide. */
export function drawDeliverer(ctx, team) {
  drawPerson(ctx, SHEET.hackX - 44, SHEET.centerY + 2, 1, TEAMS[team], {
    hands: [{ x: 30, y: 16 }, { x: 12, y: 24 }],
    lean: 0.42, crouch: 1,
  });
}

/** Dotted predicted path while aiming, ending in a ghost stone and ring. */
export function drawAimGuide(ctx, pathPts, team) {
  ctx.save();
  ctx.fillStyle = TEAMS[team].color;
  pathPts.forEach((p, i) => {
    if (i % 2) return;
    ctx.globalAlpha = 0.75 * (1 - i / pathPts.length) + 0.15;
    ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, 7); ctx.fill();
  });
  const end = pathPts[pathPts.length - 1];
  if (end) {
    ctx.globalAlpha = 0.35;
    ctx.beginPath(); ctx.arc(end.x, end.y, STONE_RADIUS, 0, 7); ctx.fill();
    ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.arc(end.x, end.y, STONE_RADIUS + 5, 0, 7);
    ctx.strokeStyle = TEAMS[team].color; ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 5]); ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.restore();
}

function hammerIcon(ctx, x, y) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.6);
  ctx.fillStyle = '#8a5a2b'; ctx.fillRect(-2.5, -2, 5, 20);
  ctx.fillStyle = '#d8dee5'; roundRect(ctx, -11, -11, 22, 10, 3); ctx.fill();
  ctx.restore();
}

/** Top scoreboard: title, rival and ladder, end, hammer, score and stones. */
export function drawScoreboard(ctx, state) {
  const rival = RIVALS[state.rival];
  ctx.save();
  ctx.fillStyle = 'rgba(10,24,38,.88)';
  roundRect(ctx, 36, 18, VIEW.width - 72, 84, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.stroke();

  ctx.fillStyle = '#f4f9fc';
  ctx.font = '700 27px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('Button & Broom', 58, 54);
  ctx.font = '600 13.5px system-ui, sans-serif'; ctx.fillStyle = '#9fc3dd';
  const sub = `LANTERN BONSPIEL · YOU vs ${rival.name.toUpperCase()}`;
  ctx.fillText(sub, 58, 80);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd640'; ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(`END ${Math.min(state.end, MATCH.ends)} / ${MATCH.ends}`, 472, 58);
  ctx.font = '600 14px system-ui, sans-serif'; ctx.fillStyle = '#9fc3dd';
  const hammerText = state.phase === 'over' ? 'MATCH RESULT'
    : state.hammer === 0 ? 'YOU HAVE HAMMER' : `${rival.short} HAS HAMMER`;
  ctx.fillText(hammerText, 472, 82);
  hammerIcon(ctx, 472 - ctx.measureText(hammerText).width / 2 - 22, 74);

  // Score grid: one column per end plus total.
  const gx = 706, colW = 58;
  const names = ['YOU', rival.short];
  ctx.font = '700 13px system-ui, sans-serif'; ctx.fillStyle = '#9fc3dd';
  for (let e = 0; e < MATCH.ends; e++) ctx.fillText(String(e + 1), gx + e * colW, 40);
  ctx.fillText('TOTAL', gx + MATCH.ends * colW + 14, 40);
  TEAMS.forEach((team, t) => {
    const y = 64 + t * 26;
    ctx.textAlign = 'right'; ctx.fillStyle = t === 1 ? rival.color : team.color;
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText(names[t], gx - 30, y);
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
      ctx.fillStyle = t === 1 ? rival.color : team.color; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1.5; ctx.stroke();
    }
  });
  ctx.restore();
}

/** Shot-call panel: the five calls, the chosen one lit, with its brief. */
export function drawShotCallPanel(ctx, state) {
  const x = 48, y = 128, w = 262;
  const rowH = 28, h = 36 + SHOT_CALLS.length * rowH + 34;
  ctx.save();
  ctx.fillStyle = 'rgba(10,24,38,.88)';
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,64,.55)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffd640';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText('SHOT CALL', x + 16, y + 23);
  ctx.fillStyle = '#9fc3dd'; ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText('press 1–5, then fine-tune', x + 108, y + 23);
  SHOT_CALLS.forEach((call, i) => {
    const ry = y + 34 + i * rowH;
    const active = state.shotCall === i;
    if (active) {
      roundRect(ctx, x + 8, ry, w - 16, rowH - 4, 8);
      ctx.fillStyle = TEAMS[0].color; ctx.fill();
    }
    // Key chip.
    roundRect(ctx, x + 16, ry + 2, 22, 20, 6);
    ctx.fillStyle = active ? '#fff' : '#22384f'; ctx.fill();
    ctx.fillStyle = active ? TEAMS[0].dark : '#dceef7';
    ctx.font = '800 14px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(call.key, x + 27, ry + 17);
    ctx.textAlign = 'left';
    ctx.fillStyle = active ? '#fff' : '#e6f2fa';
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText(call.name, x + 48, ry + 18);
    ctx.textAlign = 'right';
    ctx.fillStyle = active ? 'rgba(255,255,255,.85)' : '#9fc3dd';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText(`${call.zone} WEIGHT`, x + w - 16, ry + 17);
  });
  const call = SHOT_CALLS[state.shotCall];
  ctx.textAlign = 'left'; ctx.fillStyle = '#dceef7';
  ctx.font = '600 12.5px system-ui, sans-serif';
  ctx.fillText(call ? call.desc + '.' : 'Pick a call or aim freehand.', x + 16, y + h - 13);
  ctx.restore();
}

/** Rival card at the top of the house: who you face and the ladder rung. */
export function drawRivalCard(ctx, state) {
  const rival = RIVALS[state.rival];
  const x = 1002, y = 130, w = 230, h = 66;
  ctx.save();
  ctx.fillStyle = 'rgba(10,24,38,.88)';
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = rival.color; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fc3dd'; ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText(`RIVAL ${state.rival + 1} OF ${RIVALS.length} · LANTERN BONSPIEL`, x + 14, y + 20);
  ctx.fillStyle = '#f4f9fc'; ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillText(rival.name, x + 14, y + 45);
  // Ladder rungs with names, current rung lit.
  ctx.font = '700 10px system-ui, sans-serif';
  RIVALS.forEach((r, i) => {
    const rx = x + 12 + i * 70;
    ctx.beginPath(); ctx.arc(rx + 5, y + h - 11, 4.5, 0, 7);
    ctx.fillStyle = i === state.rival ? '#ffd640' : i < state.rival ? '#5fc98a' : 'rgba(159,195,221,.4)';
    ctx.fill();
    ctx.fillStyle = i === state.rival ? '#ffd640' : '#9fc3dd';
    ctx.fillText(r.short, rx + 14, y + h - 7);
  });
  ctx.restore();
}

/** Big event ribbon: SWEEP! while brushing, count call after a delivery. */
export function drawEventBanner(ctx, state, t) {
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (state.phase === 'sliding' && state.sweeping) {
    const pulse = 1 + Math.sin(t * 10) * 0.035;
    ctx.translate(640, 172); ctx.scale(pulse, pulse); ctx.rotate(-0.03);
    ctx.font = 'italic 900 58px system-ui, sans-serif';
    ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(10,24,38,.9)';
    ctx.strokeText('SWEEP!', 0, 0);
    ctx.fillStyle = '#ffd640'; ctx.fillText('SWEEP!', 0, 0);
  } else if (state.banner && t < state.banner.until) {
    ctx.font = '900 30px system-ui, sans-serif';
    const w = ctx.measureText(state.banner.text).width + 56;
    roundRect(ctx, 640 - w / 2, 146, w, 50, 25);
    ctx.fillStyle = 'rgba(10,24,38,.9)'; ctx.fill();
    ctx.strokeStyle = '#ffd640'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#f4f9fc';
    ctx.fillText(state.banner.text, 640, 172);
  }
  ctx.restore();
}

/** Bottom control strip: message, zoned weight meter, curl, sweep prompt. */
export function drawControls(ctx, state, aim) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,24,38,.88)';
  roundRect(ctx, 36, 656, VIEW.width - 72, 52, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.stroke();

  ctx.textAlign = 'left'; ctx.fillStyle = '#f4f9fc';
  ctx.font = '600 16.5px system-ui, sans-serif';
  let msg = state.message;
  while (msg.length > 4 && ctx.measureText(msg).width > 596) msg = msg.slice(0, -2);
  if (msg !== state.message) msg = msg.trimEnd() + '…';
  ctx.fillText(msg, 58, 689);

  if (state.phase === 'aim') {
    // Weight meter split into GUARD / DRAW / HIT / PEEL zones.
    const mx = 672, mw = 316, my = 678, mh = 15;
    ctx.font = '700 11.5px system-ui, sans-serif'; ctx.fillStyle = '#9fc3dd';
    ctx.fillText('WEIGHT (wheel / W S)', mx, 671);
    const call = SHOT_CALLS[state.shotCall];
    if (call) {
      ctx.textAlign = 'right'; ctx.fillStyle = '#ffd640';
      ctx.fillText(`CALL: ${call.name}`, mx + mw, 671);
      ctx.textAlign = 'left';
    }
    ctx.save();
    roundRect(ctx, mx, my, mw, mh, 7); ctx.clip();
    for (const zone of WEIGHT_ZONES) {
      const zx = mx + mw * zone.from / 100, zw = mw * (zone.to - zone.from) / 100;
      ctx.globalAlpha = 0.32; ctx.fillStyle = zone.color;
      ctx.fillRect(zx, my, zw, mh);
      const filled = Math.min(zone.to, aim.weight) - zone.from;
      if (filled > 0) {
        ctx.globalAlpha = 1;
        ctx.fillRect(zx, my, mw * filled / 100, mh);
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    roundRect(ctx, mx, my, mw, mh, 7);
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1; ctx.stroke();
    // Needle at the current weight.
    const nx = mx + mw * aim.weight / 100;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(nx - 6, my - 3); ctx.lineTo(nx + 6, my - 3); ctx.lineTo(nx, my + 4);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(nx - 1.2, my, 2.4, mh);
    ctx.font = '800 10.5px system-ui, sans-serif'; ctx.textAlign = 'center';
    for (const zone of WEIGHT_ZONES) {
      ctx.fillStyle = zone.color;
      ctx.fillText(zone.name, mx + mw * (zone.from + zone.to) / 200, my + mh + 13);
    }
    // Curl selector.
    ctx.textAlign = 'left';
    ctx.font = '700 11.5px system-ui, sans-serif'; ctx.fillStyle = '#9fc3dd';
    ctx.fillText('CURL (A D)', 1006, 671);
    ctx.font = '800 21px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = aim.spin < 0 ? '#ffd640' : '#5b7a94';
    ctx.fillText('↺', 1024, 694);
    ctx.fillStyle = aim.spin > 0 ? '#ffd640' : '#5b7a94';
    ctx.fillText('↻', 1064, 694);
    ctx.fillStyle = '#f4f9fc'; ctx.font = '800 14px system-ui, sans-serif';
    ctx.fillText('CLICK: DELIVER', 1168, 689);
  } else if (state.phase === 'sliding' && state.turn === 0) {
    ctx.textAlign = 'right'; ctx.fillStyle = state.sweeping ? '#ffd640' : '#9fc3dd';
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillText(state.sweeping ? 'SWEEPING! farther + straighter' : 'HOLD SPACE / MOUSE TO SWEEP', 1222, 689);
  } else if (state.phase === 'sliding' || state.phase === 'aiThink') {
    ctx.textAlign = 'right'; ctx.fillStyle = '#9fc3dd';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(`${RIVALS[state.rival].name} · rival ${state.rival + 1}/${RIVALS.length}`, 1222, 689);
  }
  ctx.restore();
}

/** Centre banner for end results and the match result. */
export function drawBanner(ctx, title, lines, button) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,18,30,.5)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 680, h = 124 + lines.length * 34 + (button ? 78 : 0);
  const x = (VIEW.width - w) / 2, y = (VIEW.height - h) / 2;
  roundRect(ctx, x, y, w, h, 18);
  ctx.fillStyle = 'rgba(13,30,48,.96)'; ctx.fill();
  ctx.strokeStyle = '#ffd640'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd640'; ctx.font = '700 42px Georgia, serif';
  ctx.fillText(title, VIEW.width / 2, y + 66);
  ctx.fillStyle = '#e6f2fa'; ctx.font = '500 20px system-ui, sans-serif';
  lines.forEach((text, i) => ctx.fillText(text, VIEW.width / 2, y + 114 + i * 34));
  if (button) {
    const bw = 340, bh = 52, bx = (VIEW.width - bw) / 2, by = y + h - 72;
    roundRect(ctx, bx, by, bw, bh, 12);
    ctx.fillStyle = '#c62f3b'; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillText(button, VIEW.width / 2, by + 34);
    ctx.restore();
    return { x: bx, y: by, w: bw, h: bh };
  }
  ctx.restore();
  return null;
}

/**
 * Menu: title, the rival ladder (click a rung to choose your opponent),
 * the five shot calls and the controls, over the dressed sheet.
 * Returns { button, rivalRects } for click handling.
 */
export function drawMenu(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,18,30,.42)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 784, h = 488, x = (VIEW.width - w) / 2, y = 106;
  roundRect(ctx, x, y, w, h, 18);
  ctx.fillStyle = 'rgba(13,30,48,.96)'; ctx.fill();
  ctx.strokeStyle = '#ffd640'; ctx.lineWidth = 2; ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd640'; ctx.font = '700 46px Georgia, serif';
  ctx.fillText('Button & Broom', VIEW.width / 2, y + 58);
  ctx.fillStyle = '#9fc3dd'; ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('THE LANTERN BONSPIEL · 4 ENDS · 6 STONES A SIDE · HAMMER THROWS LAST', VIEW.width / 2, y + 86);

  const colL = x + 34, colR = x + w / 2 + 22, colW = w / 2 - 56;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f4f9fc'; ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText('RIVAL LADDER — click to choose', colL, y + 124);
  ctx.fillText('SHOT CALLS — press 1–5 to aim', colR, y + 124);

  const rivalRects = [];
  RIVALS.forEach((rival, i) => {
    const ry = y + 138 + i * 76;
    const active = state.rival === i;
    roundRect(ctx, colL, ry, colW, 66, 12);
    ctx.fillStyle = active ? 'rgba(255,214,64,.16)' : 'rgba(255,255,255,.05)'; ctx.fill();
    ctx.strokeStyle = active ? '#ffd640' : 'rgba(255,255,255,.18)';
    ctx.lineWidth = active ? 2.5 : 1.2; ctx.stroke();
    ctx.beginPath(); ctx.arc(colL + 26, ry + 33, 15, 0, 7);
    ctx.fillStyle = rival.color; ctx.fill();
    ctx.fillStyle = '#10202f'; ctx.font = '900 17px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), colL + 26, ry + 39);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f4f9fc'; ctx.font = '800 19px system-ui, sans-serif';
    ctx.fillText(rival.name, colL + 52, ry + 29);
    ctx.fillStyle = '#9fc3dd'; ctx.font = '500 13px system-ui, sans-serif';
    ctx.fillText(rival.title, colL + 52, ry + 50);
    // Precision pips: more filled, steadier hand.
    const pips = i + 1;
    for (let p = 0; p < 3; p++) {
      ctx.beginPath(); ctx.arc(colL + colW - 52 + p * 18, ry + 24, 5.5, 0, 7);
      ctx.fillStyle = p < pips ? rival.color : 'rgba(159,195,221,.3)'; ctx.fill();
    }
    ctx.fillStyle = '#9fc3dd'; ctx.font = '700 10px system-ui, sans-serif'; ctx.textAlign = 'right';
    ctx.fillText('PRECISION', colL + colW - 12, ry + 46);
    ctx.textAlign = 'left';
    rivalRects.push({ x: colL, y: ry, w: colW, h: 66 });
  });
  ctx.fillStyle = '#9fc3dd'; ctx.font = '500 13.5px system-ui, sans-serif';
  ctx.fillText('Win the match to climb to the next skip.', colL, y + 388);
  ctx.fillText('Closest to the button scores; sweep to', colL, y + 410);
  ctx.fillText('carry farther and hold the line.', colL, y + 430);

  SHOT_CALLS.forEach((call, i) => {
    const ry = y + 138 + i * 40;
    roundRect(ctx, colR, ry, 24, 24, 6);
    ctx.fillStyle = '#22384f'; ctx.fill();
    ctx.fillStyle = '#dceef7'; ctx.font = '800 14px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(call.key, colR + 12, ry + 17);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f4f9fc'; ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText(call.name, colR + 34, ry + 17);
    ctx.fillStyle = '#9fc3dd'; ctx.font = '500 12.5px system-ui, sans-serif';
    ctx.fillText(call.desc, colR + 34, ry + 33);
  });
  ctx.fillStyle = '#dceef7'; ctx.font = '600 13.5px system-ui, sans-serif';
  ctx.fillText('Mouse aims · wheel weight · A/D handle', colR, y + 356);
  ctx.fillText('Click deliver · hold SPACE to sweep', colR, y + 378);
  ctx.fillText('R restart · M mute · Enter start', colR, y + 400);

  const bw = 320, bh = 50, bx = (VIEW.width - bw) / 2, by = y + h - 66;
  roundRect(ctx, bx, by, bw, bh, 12);
  ctx.fillStyle = '#c62f3b'; ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = '800 20px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(`FACE ${RIVALS[state.rival].short}`, VIEW.width / 2, by + 33);
  ctx.restore();
  return { button: { x: bx, y: by, w: bw, h: bh }, rivalRects };
}

/** Shot-stone marker: ring the stone that is currently counting first. */
export function shotStone(stones) {
  const inPlay = stones.filter((s) => inHouse(s));
  if (!inPlay.length) return null;
  return inPlay.sort((a, b) => distToButton(a) - distToButton(b))[0];
}
