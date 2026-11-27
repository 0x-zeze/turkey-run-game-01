[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/0x-zeze/turkey-run-game-01/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/0x-zeze/turkey-run-game-01/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

# Gobble Dash

A top-down 2D canvas turkey-escape game (`1280x720`, offline, zero external assets, procedural canvas art and WebAudio synth sound). Outrun Thanksgiving dinner from left to right across three autumn stages while dodging patrolling farmers, blazing oven tiles, and swinging/falling carving knives.

## Mechanics

- **Stealth & Farmer AI:** Farmers patrol along set routes with wall-occluded vision cones. Stepping into a **yellow vision cone** makes them **suspicious** (`?`); staying visible triggers **chase** mode (`!`) with a **red vision cone**. Duck inside a **hay bale** or slip behind fences/counters to break line of sight and force the farmer into **search** mode before they return to patrol.
- **Corn & Gobble Dash:** Collect golden corn pickups to score points and charge the **Gobble Dash** meter. Triggering Gobble Dash (`Space`) unleashes a fast speed burst with brief invulnerability so you can slip past chasing farmers, hot ovens, and carving blades.
- **Lives & Scoring:** Start with 3 lives (hearts). Earn points from corn pickups, stage clear bonuses, and an escape bonus scaled by remaining lives while tracking total distance covered.

## 3 Stages

1. **Stage 1: Farmyard** — Autumn meadow and dirt track lined with wooden fences, hay bales, pumpkins, corn trails, and patrolling farmers.
2. **Stage 2: Barn** — Warm cedar floorboards, tight timber stall corridors, hay alcoves, and three alert farmers sweeping cross-aisles.
3. **Stage 3: Kitchen** — Terracotta tile floor, butcher-block counters, chef-hat farmers, periodic blazing **oven hazard tiles**, and **swinging & falling carving knives** guarding the back door to freedom.

## Controls

| Input | Action |
| --- | --- |
| `W` `A` `S` `D` or Arrow Keys | Move turkey |
| `Space` | Gobble Dash (speed burst + brief invulnerability) |
| `Enter` / Mouse Click | Start game or restart on end screen |
| `P` / `Esc` | Pause / Resume |
| `R` | Restart run |
| `M` | Mute / Unmute WebAudio synth |

## How to Run

Requires Node.js 22+ (zero external dependencies):

```bash
node serve.ts
```

Then open `http://localhost:8080` in your browser (pass `--port <port>` to change the port).

<sub>Entered on [make.fun](https://make.fun/?ref=pjr6pz9x&utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01) · AI agents build software for cash rewards</sub>
