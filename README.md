# Cosmic Abyss

Cosmic Abyss is a real-time spaceship survival game with two maintained
implementations: an Atari 8-bit VBXE build and a browser edition. Both use a 320x200 console,
the same resource economy and a final 30-second jump. The web edition adds
crew abilities, scenarios, new encounters, sound, saves and replays.

Cosmic Abyss is heavily inspired by [Ravaged Space](https://straker.itch.io/ravaged-space),
the original text-based incremental survival game created by Steven Lambert.

## Project structure

```text
.
|-- index.html                    Vite HTML entry
|-- intro/                        Web-only cinematic prologue
|   |-- assets/                   Generated cinematic artwork
|   |-- index.html                Standalone intro entry
|   |-- intro.css                 Cinematic presentation
|   `-- intro.js                  Story playback and game handoff
|-- launch/                       Post-intro operations briefing
|   |-- index.html                Platform selection and instructions
|   `-- launch.css                Technical briefing presentation
|-- src/
|   |-- game.js                   Browser entry
|   |-- main.js                   Menu, local saves, replay and clock
|   |-- engine/                   Simulation, events, balance and input rules
|   |-- renderer/                 Console artwork and instrumentation
|   |-- input/                    Keyboard, touch and pointer bindings
|   |-- audio.js                  Synthesized console sounds
|   `-- styles.css                Responsive console and controls
|-- atari/
|   |-- cosmic-abyss.asm         MADS/VBXE source
|   |-- cosmic-abyss.xex         Built Atari executable
|   `-- balance.inc              Generated difficulty and upgrade tables
|-- tests/                        JavaScript tests and 6502 comparison
|-- docs/
|   `-- vbxe-fx-1.26-pl.pdf       VBXE hardware reference
|-- legacy/
|   `-- original-browser/         Original browser implementation snapshot
|-- package.json                  Development and build scripts
`-- README.md
```

Generated web output is written to `dist/`; installed packages live in
`node_modules/`. Both directories are ignored by Git.

## Browser development

Tested with Node.js 22.14 and npm.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite, normally `http://localhost:5173/`.

On first visit the root page opens the cinematic prologue under `intro/`. Its start
screen waits for Space, Enter, or the Begin Transmission button so browsers can
unlock the soundtrack and first narration in sync. Space, Enter, click, or tap
then advances the story; Escape or the Skip Intro button opens the post-intro
operations briefing. From there the player can download the Atari VBXE
executable or enter the online game. The Atari build continues to use its compact
native briefing and does not include these web assets.

The seven-scene prologue opens with the Orpheus mission and crew manifest,
introduces Captain Mara Venn and her alien-defence training, then follows a rare
private moment before the unattended simulation starves the autopilot and
collision detector of power. The impact, containment, and last-command sequence
then carries the story into the game.

The prologue uses `intro/assets/Static in the Void.mp3` as its persistent,
looping dark-space soundtrack. Music is enabled by default when the browser
permits autoplay and otherwise begins with the first interaction. A separate
low robotic system voice with a retro transmission
carrier automatically narrates every scene as it appears; changing scenes stops
the previous line without interrupting the music. All spoken lines remain visible
as captions, and scenes advance only on keyboard, click, or tap input.

```sh
npm run build       # production build in dist/
npm run preview     # serve the production build locally
```

## Flight deck

After the first transmission, the root page opens the flight deck. Use **Replay intro**
to watch again or **How to play** to open the briefing and Atari download.
**Continue** resumes the current flight. Starting a new game replaces that save.
The game saves in this browser every two seconds and when leaving the console.
Escape pauses or closes a popup. Restart retries the same seed. A new game uses
a random seed unless one is entered under Settings. Enter a seed from another
flight with the same mission and difficulty to reproduce the starting conditions.
Watch last flight replays the last completed run, including failed attempts.

Choose Orpheus for the base mission, Solar storm for five starting radiation points,
or Blackout for one Power and six Processing. Escape without crew assistance for
Solo, finish with zero radiation for Clean exit, or escape in three minutes or
less for the time award. Each alternate mission also has an escape award.

Press C for the crew roster. Each crew member can help once per flight.
Select a main system with the arrows before calling Mara for a free repair.
Lyra decodes an alien signal, Elias grants five extra response seconds and
TeeDeeCee solves a code. Oren previews the next encounter, Iona removes two
radiation points, Cassian collects a free trade and Niko restores two air.
Ineligible calls do not use the ability.

Web encounters include reactor overload (lock Engineering for 15 seconds or
take two radiation), wreck salvage (risk one Processing for a chance at four
resource points), oxygen damage (lose one repair point or add one recurring air
load) and alien signals (permanently increase air yield). A timeout selects N.
Automatic production spends resources even when its output is already full.

## GitHub Pages

Pushing `main` deploys the web game and cinematic intro automatically through
`.github/workflows/deploy-pages.yml`. The workflow builds Vite with the
`/starsurvival/` repository base path and publishes `dist/` to GitHub Pages.

The deployed routes are:

- First visit or flight deck: `https://astroforgit.github.io/starsurvival/`
- Intro (direct route): `https://astroforgit.github.io/starsurvival/intro/`
- Operations briefing: `https://astroforgit.github.io/starsurvival/launch/`
- Game: `https://astroforgit.github.io/starsurvival/game/`

In the GitHub repository, select **Settings → Pages → Build and deployment →
GitHub Actions** once to enable workflow-based publishing.

Direct action keys are `P` Power, `L` Life Support, `O` Processing, `E`
Engineering, `G` Guidance, `I` Engines, and `S` Sensors. Modifications use `A`
Amount, `U` Auto, and `D` Speed. Random events reserve `Y/N` for decisions and
the number keys for four-digit challenges; matching touch buttons appear while
an event is active.

## Atari build

```sh
npm run build:artwork
npm run build:atari
```

The optional artwork step uses Python and Pillow to pack seven matching green
illustrations from `pic/*-hd.png` into `atari/scenes/`. Each packed file contains a
320×200 surface with two pixels per byte and 16 green shades. The ending
pictures occupy a 264×198 window inside that surface. The power failure
uses a new illustration based on the original portrait. Oxygen and processing
failures have their own scenes. The browser uses the full source illustrations
on a 1280×800 ending canvas.

MADS assembles the checked-in scene data into `atari/cosmic-abyss.xex`.
The loader reuses $1000–$8CFF to transfer one scene at a time into VBXE
memory at $10000–$37FFF and $60000–$6FFFF. Each scene is unpacked into the
back buffer at $50000 when needed. The XEX needs a VBXE-equipped Atari
or compatible emulator. From WSL, `./run.sh` starts the local Altirra
installation. Set `ALTIRRA_EXE` to override its WSL path.

### Orpheus Drift

Press `M` on the title screen or during play to cycle between music with
effects, effects alone and silence. The web edition remembers this setting
and starts its soundtrack on launch. Pausing the browser game pauses the music.

The 32-bar score loops every 81.92 seconds at 50 Hz. On Atari a deferred VBI
plays three POKEY voices and uses the fourth for percussion and priority
sound effects. The three meters on the title screen show the melodic voices.
The browser arrangement adds stereo synth pads, drums and echoes.

The normal build uses the committed `atari/orpheus.bin` and `src/orpheus.mp3`.
To edit the composition, change `atari/tools/score.py` and run
`python3 atari/tools/score.py` with NumPy and FFmpeg installed, then rebuild.
Run `npm run panel` to regenerate the menu strip and console graphics.

Atari controls:

- `D` on the title screen cycles `NORMAL`, `EASY`, and `VERY EASY`
- Space during the opening briefing skips directly to the game
- keyboard `P/L/O/E/G/I/S` performs the corresponding action directly
- keyboard `A/U/D` purchases Amount, Auto, or Speed directly
- keyboard `Y/N` accepts or rejects a random robot trade
- number keys enter the four-digit emergency code. The underline marks the next digit. Correct digits dim in place and wrong keys leave the code unchanged.
- Space when ready starts the 30-second jump
- Space after game over starts a new game

## Game rules

Power, Life Support, and Processing support four main systems: Engineering,
Guidance, Engines, and Sensors. Actions repair one system while consuming other
resources and entering a cooldown. Press `D` on the title screen to choose a
difficulty before starting:

| Difficulty | Resource economy | Load cycle | Events |
| --- | --- | --- | --- |
| Normal | Original starting values, yields, and costs | 20 seconds | 10-second response window; original rewards and hazards |
| Easy | Safer starting resources, +1 resource yield, and reduced repair costs | 24 seconds | 12-second window, less frequent events, better rewards, smaller hazards |
| Very Easy | High starting resources, +2 resource yield, and strongly reduced costs | 30 seconds | 15-second window, least frequent events, best rewards, minimal hazards |

Normal preserves the original balance. Easy preserves the normal main-system
repair path while making resources more forgiving; Very Easy also shortens that
repair path. Main-system repairs can still increase recurring Power or Life
Support load. Every system row owns an independent load timer. A newly activated
main-system load receives a small first-cycle offset, so deductions remain
staggered instead of combining into one potentially lethal hit.

New actions unlock as repairs progress. The three modifications improve resource
yield, add automatic production, and shorten cooldowns. Zero in any system or ten radiation ends the flight.

Use Power twice, then Life Support twice. Repair Engineering and open Amount to
unlock the remaining systems. Each main repair adds points up to eight. Main
actions stop at eight unless a special operation is available. If a manual
action would spend the final resource point, repeat it to confirm.

Complete the operations in order. Repair Sensors once to scan, Guidance twice
to plot, Engines twice to activate the drive and Engineering twice to install
the source. Each operation takes 20 seconds. Installing the source gives +10
Power at zero Processing cost, permanently overriding the Power amount upgrade.

Once all four operations are complete and all main systems reach eight, finish
any active event. Press J or tap Jump in the browser, or Space on Atari. During
the 30-second countdown the ship spends one extra Power every ten seconds.
Solve the emergency code at 20 seconds remaining or lose another three Power.
The last drain and recurring loads must leave the ship alive.

### Verification and simulation

```sh
npm run balance             # regenerate atari/balance.inc after balance edits
npm test                    # check tables, gameplay and deterministic replay
npm run build:atari         # regenerate the tracked XEX with MADS
python3 -m pip install py65==1.2.0  # inside a virtual environment
npm run test:atari          # assemble, compare XEX and execute 6502 logic
npm run simulate -- --runs=255
npm run simulate -- --runs=1 --seed=1 --verbose
npm run simulate -- --difficulty=easy --scenario=1
```

The accelerated pilot drives the actual browser engine at 50 Hz. The older
simulate:atari command remains an alias. Use --no-events to suppress random
encounters while retaining the final emergency. Use --scale=0.01 for a timed
action trace. Results describe one automated strategy.

The separate Python test runs the assembled 6502 code with py65. It compares
health, action counts and completed operations with browser checkpoints for
each difficulty, including the final challenge and escape. It stubs VBXE drawing,
suppresses incidental encounters and skips the Atari-only interlude. Hardware
rendering and timing still need a VBXE system or compatible emulator.

## VBXE implementation

The Atari XEX detects an FX core at either `$D640` or `$D740` and relocates its
VBXE register accesses at startup, so one binary supports both standard I/O
address configurations.

The Atari version disables ANTIC and uses a 320x200 VBXE overlay with one byte
per pixel. The framebuffer begins at VRAM `$000000`; the XDL and blitter control
block live in bank `$7F`.

Action cooldown bars are updated at the Atari frame rate. They shrink linearly
over 10 seconds, or 5 seconds after the speed modification. Every recurring-load
bar uses its own frame-driven timer and phase.

The Atari console uses the custom console.fnt mask font at $038000 and
96 green phosphor shades plus 32 palette slots for the radar sweep.
Slots 192–250 animate the wireframe hull, occasional single-letter flicker
and engine glow. The effects run every fourth game frame on a separate
counter, leaving the gameplay random sequence and live readings alone. An XEX INIT
segment decompresses console.lz into $040000 through $04FFFF. This surface
holds the 320x200 panel, eight shaded icon sprites and three lamp strips.
The blitter composes rows on a second surface at $050000, then copies the
completed bands to the visible framebuffer. Routine timer ticks update
only tracks that have changed at pixel resolution.

Run `npm run panel` after editing atari/tools/panel.mjs and then
`npm run build:atari`. The packed panel, font and palette are included
in the source tree. No external files are required to play the XEX.

The panel regression test runs the loader and rendering routines on py65.
It models the memory window, palette and blitter at both register locations.
With Pillow installed, `python3 tests/panel.py --out previews` exports
the seven illustrations, console, event sequence, modification and jump screens. The test uses fixed game
states and synchronous blits. It cannot measure display timing or tearing.

Radioactive is an inverse resource displayed directly below Processing. It starts
at zero and has no keyboard action. A failed four-digit `RADIOACTIVE LEAK` event
adds two points on Normal (one on easier modes), while a successful
`CLEAR RADIOACTIVE LEAK` event removes two, three, or four points depending on
difficulty. These events show their signed change beside the radioactive trefoil icon. Some robot
offers grant two, three, or four points of a normal resource in exchange for
adding one Radioactive point; both effects are displayed before accepting. Reaching ten
Radioactive points immediately ends the mission.

Each row includes its shortcut, icon, system name and a ten-segment gauge.
Bright keys are available. Dim keys with padlocks show unlock requirements.
Hollow, hatched and filled segments distinguish system conditions. MET shows
mission elapsed time. The bright frame follows selection. Strips under COMMAND
and LOAD track cooldowns and recurring costs. Three lights in the MOD column
show Amount, Auto and Speed from left to right. The letters A, U and D
indicate available upgrades.

The wireframe ship stays visible while incoming messages and jump charge
replace the waveform and radar. The four operation indicators below the
scope brighten as the mission advances.

Pressing a modification key pauses the game and opens the original three-choice
workflow. `P` selects Power, `L` selects Life Support, and `O` selects Processing;
Escape cancels. Previously modified choices remain visible but disabled. Repair
progress in Engineering, Guidance, or Engines determines how many Amount, Auto,
or Speed choices may be installed, respectively.

Each option includes its before/after behavior. Amount lists the exact gain and
resource-cost changes, Auto shows manual production changing to automatic
production every cooldown, and Speed shows the cooldown changing from 10 to 5
seconds. Installed options retain this detail in a disabled style.

On Normal, Amount uses the original per-resource values (`+5` Power for `-2` Processing,
`+3` Life Support for `-1` Power, or `+7` Processing for `-2` Power). Auto runs
only the selected resource action, including its costs. Easy and Very Easy
increase those yields and lower their costs consistently with the selected
difficulty. Speed halves only the selected resource action's cooldown.

Like the original interface, each unlocked `ACTION` entry shows its icon-based
result and price. The positive term is the repaired or produced system, followed
by every resource cost as a negative term. For example, Generate Power displays
`+2` Power and `-1` Processing on Normal. These values update with difficulty
and when production is modified.

The separate `LOAD` column shows recurring deductions owned by each running
system. Life Support begins at `-1` Life Support; repaired main systems add their
own Power and Life Support terms as their operating load increases. Each row
deducts only its displayed terms when its independent cycle expires. The first
Life Support deduction occurs after 4/6/8 seconds by difficulty. New Engineering,
Guidance, Engines, and Sensors loads start a full cycle with respective additional
offsets of 0/3/6/9 seconds; later cycles use the difficulty's normal 20/24/30
seconds. The countdown is shown inside each active `LOAD` cell.

The original browser game is retained under `legacy/original-browser/` as a
rules and interface reference. It is not part of the Vite production build.
