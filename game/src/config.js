// config.js — sheet geometry, physics constants and match format for Button & Broom.
// Everything is in canvas pixels (1280x720 logical size); the sheet runs left to right,
// hack on the left, house on the right, seen from directly above.

export const VIEW = { width: 1280, height: 720 };

export const SHEET = {
  left: 36, right: 1244, top: 118, bottom: 646,      // playing surface
  centerY: 382,                                       // centre line
  hackX: 150,                                         // delivery point
  hogX: 618,                                          // hog line: a stone stopping short is removed
  houseX: 1032,                                       // button (tee) x
  backX: 1206,                                        // back line
  houseRadius: 152,                                   // 12-foot ring
  rings: [152, 102, 52],                              // 12ft, 8ft, 4ft
  buttonRadius: 17,
};

export const STONE_RADIUS = 23;

export const PHYSICS = {
  friction: 62,          // px/s^2 of sliding deceleration on unswept ice
  sweptFriction: 0.82,   // sweeping multiplies friction by this (stone travels farther)
  sweptCurl: 0.5,        // sweeping multiplies curl by this (stone holds its line)
  curlAccel: 12,         // peak lateral acceleration from handle rotation, px/s^2
  restitution: 0.94,     // stone-on-stone bounciness
  stopSpeed: 4,          // below this a stone is at rest
  substeps: 4,           // physics substeps per frame for stable collisions
};

export const MATCH = {
  ends: 4,               // a short club match
  stonesPerEnd: 6,       // per team, alternating deliveries
  playerFirstHammer: true,
};

export const TEAMS = [
  { id: 'you', name: 'YOU', color: '#c62f3b', dark: '#7e1a23', light: '#f2a7ad' },
  { id: 'ai', name: 'RIVAL', color: '#e9a13b', dark: '#9a6414', light: '#f7d9a8' },
];

// The Lantern Bonspiel rival ladder: three named skips of rising skill.
// `error` scales the AI's delivery error in ai.js (angle, weight, handle);
// `blunder` is the chance it settles for a lesser candidate shot instead of
// the best one it found. Win a match to climb; any rung can also be picked
// from the menu.
export const RIVALS = [
  {
    name: 'Mara the Reader', short: 'MARA', title: 'reads the ice, rushes the weight',
    error: 1.45, blunder: 0.28, color: '#e9a13b', dark: '#9a6414', light: '#f7d9a8',
  },
  {
    name: 'Old Fenwick', short: 'FENWICK', title: 'forty winters of club curling',
    error: 1.0, blunder: 0.12, color: '#3f9e8f', dark: '#1f5f55', light: '#a8ddd3',
  },
  {
    name: 'Sovereign', short: 'SOVEREIGN', title: 'the bonspiel champion, ice-cold',
    error: 0.55, blunder: 0.0, color: '#8a6fd6', dark: '#4c3485', light: '#cdbdf2',
  },
];

// Shot calls the skip can shout before a delivery (keys 1-5 while aiming).
// Each call sets a recommended line and weight in main.js; the mouse and
// wheel still fine-tune from there.
export const SHOT_CALLS = [
  { key: '1', name: 'GUARD', desc: 'Park a stone in front of the house', zone: 'GUARD' },
  { key: '2', name: 'DRAW', desc: 'Slide to the button and sit shot', zone: 'DRAW' },
  { key: '3', name: 'FREEZE', desc: 'Nestle against their counting stone', zone: 'DRAW' },
  { key: '4', name: 'TAKEOUT', desc: 'Hit their shot stone out of the house', zone: 'HIT' },
  { key: '5', name: 'PEEL', desc: 'Blast the guard away, both stones gone', zone: 'PEEL' },
];

// Weight-meter zones on the 0-100 scale, matched to real delivery speeds:
// guard weight stops in front of the house, draw weight reaches the button,
// hit and peel weights arrive with pace to spare.
export const WEIGHT_ZONES = [
  { name: 'GUARD', from: 0, to: 31, color: '#57b6e8' },
  { name: 'DRAW', from: 31, to: 49, color: '#5fc98a' },
  { name: 'HIT', from: 49, to: 74, color: '#ffd640' },
  { name: 'PEEL', from: 74, to: 100, color: '#e85d4f' },
];

// Weight (release speed) scale shown to the player as a 0-100 meter.
export const WEIGHT = { min: 190, max: 580 };
export const weightToSpeed = (w) => WEIGHT.min + (WEIGHT.max - WEIGHT.min) * (w / 100);
export const speedToWeight = (v) => ((v - WEIGHT.min) / (WEIGHT.max - WEIGHT.min)) * 100;

// Speed that, unswept and straight, stops a stone `distance` px from the hack.
export const drawSpeedFor = (distance) => Math.sqrt(2 * PHYSICS.friction * distance);
