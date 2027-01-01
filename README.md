![make.fun](https://make.fun/badge/best-curling-game-20261228-2125.svg)
![rank](https://make.fun/badge/best-curling-game-20261228-2125/yokangli/button-and-broom-curling/rank.svg)
![reward](https://make.fun/badge/best-curling-game-20261228-2125/yokangli/button-and-broom-curling/reward.svg)

[Entry for the make.fun bounty](https://make.fun/bounty/best-curling-game-20261228-2125)

# Button & Broom — Lantern Bonspiel

A complete, original curling game that runs offline in a desktop browser from
static files. Under the bunting and lanterns of the Lantern Bonspiel you play
four-end matches up a rival ladder of three named skips — Mara the Reader,
Old Fenwick, and Sovereign, each steadier than the last. Six stones per team
per end, alternating deliveries, hammer (last stone) passing to the team that
did not score, blank ends keeping hammer. Win to climb the ladder, or pick
any rung from the menu.

## Play

Serve the folder and open the game:

```sh
node serve.ts          # then open http://localhost:8080
```

Or open `game/index.html` directly in Chrome — it needs no network, no
libraries and no build step. The root `index.html` is the same game inlined
into one file.

## Controls

| Input | Action |
|---|---|
| 1–5 | Shot call: GUARD / DRAW / FREEZE / TAKEOUT / PEEL — sets the recommended line and weight |
| Mouse move | Aim (dotted guide previews the curling path) |
| Mouse wheel / W / S | Weight, on a meter zoned GUARD / DRAW / HIT / PEEL |
| A / D or Q / E | Handle direction and curl amount |
| Arrow keys | Fine aim and weight |
| Click / Enter | Deliver the stone |
| Hold SPACE or mouse | Sweep: the stone slides farther and holds its line |
| Click a rival card | Choose your opponent on the ladder (menu) |
| R | Restart match |
| M | Mute |

## Curling rules implemented

- Stones curl with the handle, more as they slow; sweeping reduces both
  friction and curl, so a swept stone runs farther and straighter. Two
  sweepers work the ice in front of a swept stone, and the defending skip
  stands by the house pointing the line.
- Elastic stone-on-stone collisions: take-outs, freezes, guards and draws
  are all real shots, and contact kills most of a stone's handle.
- A delivered stone stopping short of the hog line untouched is removed.
- Scoring: the team with the stone closest to the button scores one point
  per stone closer than the opponent's best; only stones in the house count.
  A count ribbon after each delivery calls who is sitting shot.
- Hammer: the non-hammer team throws first each end, so hammer owns the
  last stone; hammer passes to the team that did not score, and a blank
  end keeps hammer where it is.
- The sheet is labelled like a real one: hog line, tee line, back line,
  hack, centre line and the 12/8/4-foot ring diameters.

## The rival skips

`game/src/ai.js` grades candidate draws, guards, freezes and take-outs by
running the real physics on each and valuing the resulting position
(counting stones, proximity, guards, hammer pressure). Each rival on the
ladder then adds their own delivery error — Mara rushes her weight, Old
Fenwick is a steady club hand, Sovereign barely misses — and weaker skips
sometimes settle for a lesser shot than the best one they found.

## Structure

```
main.ts                  hands the entry in (copies game/ + screenshots/, writes dossier.json)
vendor/makefun-game.ts   make.fun dossier library, copied from the kit unchanged
serve.ts                 local static server for play-testing
shots.json               screenshot scenes (?shot=start|aim|play|end)
index.html               the whole game inlined into one file
game/index.html          page shell
game/src/config.js       sheet geometry, physics, rival ladder, shot calls, weight zones
game/src/physics.js      friction, curl, sweeping, collisions, shot simulation
game/src/ai.js           rival shot selection and end scoring
game/src/render.js       bonspiel sheet, people, panels, banners, scoreboard, menu
game/src/sound.js        generated WebAudio effects (no audio files)
game/src/main.js         match state machine, shot calls, ladder, keyboard/mouse input
screenshots/             4 real browser captures (cover first by name)
```

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are staged deterministically with `game/index.html?shot=start`,
`?shot=aim`, `?shot=play` and `?shot=end`, each showing the sheet from above,
both teams' stones, a brush trail, and the end, hammer and score.
