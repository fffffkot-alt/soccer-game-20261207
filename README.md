[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/fffffkot-alt/soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/fffffkot-alt/soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Pocket Pitch — 5-a-side soccer

A complete little soccer game that runs entirely in your browser: Teal Tide vs Coral Coast, five players a side, two-minute matches, goals, saves, tackles and a full-time whistle. No build step, no network requests, no accounts — just static files, canvas 2D art painted in code, and sounds synthesised with WebAudio.

You control the highlighted Teal player (the one with the yellow ring); control switches automatically to the Teal player nearest the ball, and you can switch by clicking a teammate. Teammates and opponents are driven by a simple AI: they chase the ball, hold their shape, dribble up the pitch, and shoot when they are in range. Score more than Coral before the clock hits 0:00.

## How to play

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move the highlighted player |
| Space (hold, then release) | Shoot — the longer you hold, the harder the shot |
| X or Shift | Pass to the nearest teammate ahead |
| Click a spot | Pass toward that spot |
| Click a teammate | Switch control to them |
| P | Pause |
| R | Restart the match |
| Enter / Space | Kick off from the title screen |

After a goal the conceding team kicks off again from the centre spot. At 0:00 the full-time whistle blows and the result screen shows win, draw or lose — press R to play again.

## How to run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. (Any static file server works: `game/` is plain HTML, CSS and ES modules, and `game/index.html` is the entry point.)

## Screenshots

The four scenes in `screenshots/` are staged with `?shot=start|play|goal|end` (see `shots.json`): kick-off, mid-match action, the moment just after a goal, and full time.

## Layout

- `game/index.html` — the page and canvas
- `game/src/config.js` — tuning numbers, teams, pitch and formations
- `game/src/world.js` — match state, physics, goals, clock and kick-offs
- `game/src/ai.js` — teammate and opponent decisions
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — pitch, players, ball, scoreboard and screens
- `game/src/audio.js` — synthesised whistle, kicks, crowd and cheers
- `game/src/shots.js` — the four screenshot scenes
- `game/src/main.js` — boot and the game loop
- `main.ts` — builds `dossier.json` for the make.fun hand-in
- `serve.ts` — tiny static server for local play-testing

## License

MIT — see [LICENSE](LICENSE).
