# NEON FLUX: LAST SIGNAL

> *One signal. Endless noise. Stay bright. Stay moving.*

**NEON FLUX: LAST SIGNAL** is a fast-paced 2D neon-noir arcade survival game built with **zero frameworks** and **zero external audio/image assets**—just 3 vanilla web files (`index.html`, `style.css`, and `game.js`) totaling ~212 KB uncompressed (~47 KB zipped).

👉 **[Play Live Demo on GitHub Pages](https://akshitharshil.github.io/neon-flux-last-signal/)**

---

## Game Overview & Premise

You control a lone glowing signal weaving through an escalating geometric storm. Collect energy shards to fuel your **Flux Chain** multiplier and fill your **Phase Charge**, skim razor-close past incoming hazards to rack up **Graze** streaks, and trigger **Phase Shift** at the exact moment before impact to unleash a **Perfect Parry** shockwave.

Survive long enough and the arena shifts across **5 evolving cyber zones**:
1. **Cyan Signal** (Wave 1+)
2. **Amber Drift** (Wave 3+)
3. **Magenta Storm** (Wave 5+)
4. **Crimson Matrix** (Wave 7+)
5. **Prism Void** (Wave 10+)

---

## Features & Mechanics

### Combat & Risk/Reward Loop
- **Graze & Chain:** Skimming close past orbs awards bonus score, `+4%` Phase Charge, and builds up to a `5×` Graze streak.
- **Phase Shift:** At `100%` charge, phase into invulnerability to shatter orbs on contact for bonus score & coins—and chip active bosses to shorten their survival timer.
- **Perfect Parry:** Triggering Phase Shift right before impact triggers a `160 px` clearing shockwave, a `55 ms` hitstop freeze-frame, camera shake, bonus points, and a `+30%` Phase Charge refund.

### Game Modes & Daily Systems
- **Classic:** Endless wave progression escalating every 15 seconds across all 5 zones, with 1-of-3 perk drafts at Wave 3, Wave 8, Wave 13+, and after bosses.
- **Rush 60:** High-intensity 60-second blitz starting directly at Wave 3 with a completion coin bonus.
- **Boss Rush:** Back-to-back boss gauntlet starting immediately with **Nexus Sentinel** and escalating into **Overlord Matrix**, with perk drafts between encounters.
- **Daily Trial:** Seeded daily challenge modifiers (*Turbo Flux*, *Glass Apex*, *Splitter Storm*, *Phantom Drift*), paired with a 7-day Daily Login Streak (`+25` to `+175` coins) and a `4:30` Daily Playtime Mission (`+60` coins).

### Hazards & Boss Encounters
- **Drifter Orbs:** Multi-directional orbs entering from all four arena edges with telegraphed warnings.
- **Splitter Orbs (Wave 2+):** Amber orbs that fracture mid-flight into 3 faster child orbs.
- **Seeker Orbs (Wave 3+):** Homing orbs that subtly steer toward your signal.
- **Sweep Barriers:** Full-width horizontal laser sweeps with a narrow safe gap.
- **Expanding Pulse Rings (Wave 4+):** Growing circular shockwaves across the arena.
- **Cross-Beam Lasers (Wave 6+):** Telegraphed vertical and horizontal beam cuts.
- **Bosses:** **Nexus Sentinel** (Wave 5 — 5-way radial orb volleys + sweep barriers) and **Overlord Matrix** (Wave 10 — 6-way radial volleys + dual cross-beam lasers).

### Progression — Flux Workshop & Perks
- **6 Run-Only Perks (1-of-3 Draft):** `Graze Nova`, `Plasma Wake`, `Overclocked Core`, `Phase Refund`, `Magnet Overdrive`, and `Aegis Patch`.
- **5 Permanent Upgrades:** `Flux Cells` (faster charge), `Long Phase` (up to `1.38s` phase duration), `Signal Magnet` (up to `245 px` shard pull), `Aegis Shell` (up to 3 starting hit-absorbing shields), and `Coin Amp` (up to `+100%` coins).
- **6 Orb Skins:** `Cyan Signal`, `Solar Flare`, `Toxic Bloom`, `Ghost Ice`, `Royal Volt`, and animated rainbow `Prism Core`.
- **Goals, Medals & Ranks:** 3-slot rotating goals across 7 mission types, 8 lifetime Medals (*First Parry* through *Veteran Signal*), and 5 Rank Crests (`Recruit` → `Runner` → `Phantom` → `Apex` → `Signal Ghost`).

### Procedural Web Audio & Polish
- **100% Synthesized Audio:** Built with Web Audio API (`DynamicsCompressorNode`, LFO-modulated low-pass ambient drone, and a dynamic `Am–F–C–G` synthwave step sequencer that scales tempo and adds percussion by wave and boss state, plus procedural graze/parry/shatter chimes).
- **Live Attract Mode:** An AI-steered demo bot dodges orbs and collects shards behind the title screen.
- **Field Options:** Independent toggles for Music Drone, Sound Effects, Screen Shake, Mobile Touch Offset (floats the orb above your thumb), and High/Low FX Quality.
- **V8 Basic Ad-Free Build:** Ships with `AD_REWARDS_ENABLED = false` for a clean, interruption-free browser experience (with SDK adapter hooks cleanly decoupled).

---

## Controls

| Action | Desktop (Mouse / Keyboard) | Mobile / Touch |
| :--- | :--- | :--- |
| **Move Signal** | Mouse pointer, `WASD`, or `Arrow Keys` | Drag anywhere on the canvas |
| **Phase Shift / Perfect Parry** | `Space` or `Shift` (at 100% charge) | Tap the on-screen `PHASE` button |
| **Start / Restart Run** | `Enter`, `Space`, or Click | Tap button / arena |
| **Pause / Resume** | `P` or `Esc` | Tap top-right Pause (`‖`) button |
| **Fullscreen / Mute** | Topbar buttons (`⛶` / `◖))`) | Topbar buttons |

---

## Tech Stack & 3-File Architecture

No bundlers, no external game engines, no asset folders:

| File | Size | Responsibilities |
| :--- | :---: | :--- |
| `index.html` | ~14 KB (`13,999 B`) | Semantic HUD, screen cards (Menu, Pause, Game Over, Flux Workshop, Perk Draft, Field Options, Signal Manual), and `<canvas>` mount |
| `style.css` | ~39 KB (`39,927 B`) | Neon-noir glassmorphic UI system (`Chakra Petch` & `Space Grotesk`), responsive safe-area layouts, mode pills, and mobile touch ergonomics |
| `game.js` | ~159 KB (`163,286 B`) | Self-contained IIFE housing **13 modular ES6 classes** driving simulation, rendering, procedural audio, and persistence |

### Inside `game.js` (13-Class Modular Breakdown)
- **Core Loop & Physics:** `GameEngine`, `Player`, `ObstacleManager`, `CollisionSystem`, `ParticleSystem`, `InputManager`
- **Progression & State:** `SaveData` (`localStorage` with fault-tolerant parsing), `ScoreManager`, `MissionManager`, `ShopManager`
- **Presentation & Platform:** `UIManager`, `AudioManager` (Web Audio API synth + sequencer), `CrazyGamesSDKAdapter` (cleanly gated off in V8 Basic Ad-Free)

---

## Build Process & AI Attribution

This project was built through an **AI-assisted development workflow** using Gemini, designed and shipped by **Akshit Akkapatruni** (1st-year B.Tech ECE student, Siksha 'O' Anusandhan, Bhubaneswar).

- **What I Directed, Designed & Tested (Human-Led):**
  - Core game concept, neon-noir visual identity, 5-zone color progression, and mode lineup (Classic, Rush 60, Boss Rush, Daily Trials).
  - Risk/reward feel tuning—balancing Graze distances, Perfect Parry windows/hitstop, boss pressure, and upgrade economy.
  - End-to-end playtesting across desktop and mobile viewports (including adding the Touch Offset option, FX Quality toggle, and shipping the clean V8 Basic Ad-Free release).
  - Hosting, version packaging, and deployment to GitHub Pages.
- **Where AI Assisted (Gemini):**
  - Scaffolding and iterating on the 13-class vanilla JavaScript architecture, Canvas 2D rendering routines, and Web Audio API procedural synthwave sequencer.
  - Rapid prototyping of UI layouts, CSS animations, and refactoring features cleanly across iterations up through V8.

---

## How to Run Locally

Because the build uses pure vanilla HTML/CSS/JS, you can run it in seconds:

```bash
git clone [https://github.com/akshitharshil/neon-flux-last-signal.git](https://github.com/akshitharshil/neon-flux-last-signal.git)
cd neon-flux-last-signal
