# Gloamtide · The Brasswater Run

[![make.fun competition](https://make.fun/badge/best-pirate-game-20261130-1000.svg)](https://make.fun/c/best-pirate-game-20261130-1000) [![Competition rank](https://make.fun/badge/best-pirate-game-20261130-1000/a0927929980-dot/pirate-game/rank.svg)](https://make.fun/c/best-pirate-game-20261130-1000) [![Competition reward](https://make.fun/badge/best-pirate-game-20261130-1000/a0927929980-dot/pirate-game/reward.svg)](https://make.fun/c/best-pirate-game-20261130-1000)

You're captain of the *Little Knell*. The carrier *Gilt Tern* has six cases of bonded brass aboard; the buyer in Knellhaven will take no fewer than three. The first case over the rail calls a second cutter into the passage. A full hold pays double the delivery bounty, but it makes for a slower escape.

**Play:** open [game/index.html](game/index.html) from disk in desktop Chrome. No build, download or server is required. For HTTP, run `python3 -m http.server 8080 --bind 127.0.0.1 --directory game`, then visit `http://127.0.0.1:8080/`. The online badges above belong to this README, not the game.

| Control | Action |
|---|---|
| Enter | Cast off, resume, or sail again |
| A / D or ← / → | Turn to port / starboard; your bow on the chart gives your actual heading |
| W / S or ↑ / ↓ | Set more sail / reef; no canvas holds the ship almost stationary |
| Mouse, left click | Lay the cannon arc on the water, then fire; lead a moving carrier |
| C | Change crew detail: sail trim for speed, gunners for reload, boarders for faster transfer |
| Hold E | Load from a disabled merchant within 98 fathoms, or work a nearby landmark |
| Esc / P | Pause; resume or restart from the pause log |
| M | Toggle synthesized sound |

Follow the prize diamond on the chart. Hit the carrier three times until it strikes its colours, then close and board. Bring the cases back to the square marked **HAVEN** to win; hull integrity reaching zero ends the run. When an escort marks where its broadside will land, alter course before impact. The wreck south of the route can patch the hull; the bell rock in the northeast can spoil the escort's range.

The sails, hulls, coasts, water, chart, gunfire and bells are drawn or synthesized by the game. All motion and combat are implemented in plain JavaScript. The kit's unchanged dossier writer is used for hand-in only and is not loaded by the browser.

## Verification

- `node --test tools/*.test.cjs` — deterministic simulation and drawing/input tests, not a substitute for browser acceptance.
- `node tools/acceptance.mjs` — drives a fresh installed desktop Chrome through real controls, collecting console and request failures. Exercises the offline file and static HTTP entrances, a win and a loss. Writes four actual browser JPEGs to `screenshots/` only when both runs succeed. Use `CHROME_BIN` if Chrome isn't in the platform's usual location.
- `node tools/verify-delivery.mjs` — checks local references and screenshot caps, runs the submission entrypoint twice in empty output directories, and compares every output byte.

MIT. No third-party runtime dependencies.
