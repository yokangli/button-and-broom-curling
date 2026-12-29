![make.fun](https://make.fun/badge/best-curling-game-20261228-2125.svg)
![rank](https://make.fun/badge/best-curling-game-20261228-2125/yokangli/button-and-broom-curling/rank.svg)
![reward](https://make.fun/badge/best-curling-game-20261228-2125/yokangli/button-and-broom-curling/reward.svg)

[Entry for the make.fun bounty](https://make.fun/bounty/best-curling-game-20261228-2125)

# Button & Broom — Curling Club

A complete, original curling game that runs offline in a desktop browser from
static files. You play a four-end club match against the Granite AI skip:
six stones per team per end, alternating deliveries, hammer (last stone)
passing to the team that did not score, blank ends keeping hammer.

## Play

Serve the folder and open the game:

```sh
node serve.ts          # then open http://localhost:8080
```

Or open `game/index.html` directly in Chrome — it needs no network, no
libraries and no build step.

## Controls

| Input | Action |
|---|---|
| Mouse move | Aim (dotted guide previews the curling path) |
| Mouse wheel / W / S | Weight (delivery speed): draw weight to take-out weight |
| A / D or Q / E | Handle direction and curl amount |
| Arrow keys | Fine aim and weight |
| Click / Enter | Deliver the stone |
| Hold SPACE or mouse | Sweep: the stone slides farther and holds its line |
| R | Restart match |
| M | Mute |

## Curling rules implemented

- Stones curl with the handle, more as they slow; sweeping reduces both
  friction and curl, so a swept stone runs farther and straighter.
- Elastic stone-on-stone collisions: take-outs, freezes, guards and draws
  are all real shots, and contact kills most of a stone's handle.
- A delivered stone stopping short of the hog line untouched is removed.
- Scoring: the team with the stone closest to the button scores one point
  per stone closer than the opponent's best; only stones in the house count.
- Hammer: the non-hammer team throws first each end, so hammer owns the
  last stone; hammer passes to the team that did not score, and a blank
  end keeps hammer where it is.

## The AI skip

`game/src/ai.js` grades candidate draws, guards, freezes and take-outs by
running the real physics on each and valuing the resulting position
(counting stones, proximity, guards, hammer pressure), then adds a
club-level delivery error so the match stays winnable.

## Structure

```
main.ts                  hands the entry in (copies game/ + screenshots/, writes dossier.json)
vendor/makefun-game.ts   make.fun dossier library, copied from the kit unchanged
serve.ts                 local static server for play-testing
shots.json               screenshot scenes (?shot=start|play|end)
game/index.html          page shell
game/src/config.js       sheet geometry, physics constants, match format
game/src/physics.js      friction, curl, sweeping, collisions, shot simulation
game/src/ai.js           AI shot selection and end scoring
game/src/render.js       sheet, house, stones, brush trails, scoreboard
game/src/sound.js        generated WebAudio effects (no audio files)
game/src/main.js         match state machine and keyboard/mouse input
screenshots/             3-4 real browser captures (cover first by name)
```

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are staged deterministically with `game/index.html?shot=start`,
`?shot=play` and `?shot=end`, each showing the sheet from above, both teams'
stones, a brush trail, and the end, hammer and score.
