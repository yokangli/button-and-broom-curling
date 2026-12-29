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
  { id: 'ai', name: 'GRANITE AI', color: '#e9a13b', dark: '#9a6414', light: '#f7d9a8' },
];

// Weight (release speed) scale shown to the player as a 0-100 meter.
export const WEIGHT = { min: 190, max: 580 };
export const weightToSpeed = (w) => WEIGHT.min + (WEIGHT.max - WEIGHT.min) * (w / 100);
export const speedToWeight = (v) => ((v - WEIGHT.min) / (WEIGHT.max - WEIGHT.min)) * 100;

// Speed that, unswept and straight, stops a stone `distance` px from the hack.
export const drawSpeedFor = (distance) => Math.sqrt(2 * PHYSICS.friction * distance);
