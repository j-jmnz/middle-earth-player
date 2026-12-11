# Plan: the Mordor theme

A third theme beside Ringwraith and Rivendell (user request, 2026-12-11). Black stone, and red in every tone; the Eye's fire is the accent. It has no fog: the screens, the table and the combat spotlight each get a ground of their own. Every screen and the table change with it, as they do between the two themes there are.

The proposals and the chosen direction are on a design canvas, private to the user (`Mordor theme proposals`): the palette, every control, the screens on their pictures and the spotlight. The sections below are written for an orchestrator to run in order.

## Direction

The user chose it on the canvas (user decision, 2026-12-11).

- **Menus**: a picture of a plain of black rock under a red glow, with no Eye. The app draws embers over it and moves them.
- **Table**: a picture of black rock with a small Eye at the top edge, half out of the frame, over the phase rail. The rail's words stay readable. The ground does not move.
- **The Eye** is the book's: rimmed with fire, with a black slit for a pupil. It does not copy the films' design.
- **The pictures** are generated (Higgsfield, 2K) and committed with the app, so it works with no network. The masters are in the user's Higgsfield gallery and on the canvas.

## Roles of the colours

Each key is a role of `src/screens/kit/palette.js`. `depth` stays `"dark"` for Mordor (`src/ui/tokens.ts`), so every `t.depth === "light"` branch draws its Dark side with Mordor's tokens: a panel's haze becomes ember (`accentDeep`), a lit edge the Eye's pale fire (`accentHigh`).

| Role | Keys and values |
| --- | --- |
| Stone | night `#050202`, dusk `#0E0606`, raised `#170A09`, raisedTop `#26100D`, pressed `#36150F`, hairline `#3A1712`, felt `#050202`, feltLight `#140807` |
| Ash (text) | bone `#F4E9E1`, muted `#BFA79D`, faint `#A08A80`, danger `#FF9A80`, moon `#B98474`, ok `#A9BF86` |
| The Eye's fire | accent `#F2A03A`, accentHigh `#FFC56B`, accentDeep `#B8501C`, accentLine `#7A3A1C`, onAccent `#1C0A04`, glow `#FFB36B`, primaryTop `#FFE0AE`, primaryMid `#F2A03A` |
| Blood (the enemy) | threat `#E8352A`, threatEdge `#6E0A0A`, onThreat `#FFE1DA`, onThreatPill night |
| White heat (the phase capsule) | phase and phaseMid `#EBD3A6`, phaseTop `#FFF3DA`, phaseDeep `#A88B5C`, onPhase `#1A120A`, coin `#EBD3A6` |
| Burnt parchment | paper `#DCCBAA`, paperPressed `#C6B08A`, paperEdge `#8A5A3A`, ink `#1F140F`, inkMuted `#57402F`, inkLabel `#7A2E12`, inkLine `#4A2A1A` |
| Unchanged from Ringwraith | the spheres, treachery, quest, location, objective |

Three warm roles share the ground, so they differ in lightness and not only in hue: the fire is pale and bright, the blood deep, the white heat almost bone. The contrast and colour-vision tests (section 2) decide the final values; move a value until they pass, and never add an exemption for it.

## 1. The theme's name and its plumbing

- `src/ui/theme.ts`: `ThemeName` gains `"mordor"`. Auto (`system`) follows the device between Ringwraith and Rivendell only.
- `src/ui/table-settings.ts`: `THEME_OPTIONS` gains `"mordor"`; an unknown stored value still falls to the default.
- `src/play/chrome/settings-words.ts`, `settings-catalog.ts`: the word "Mordor", its screen reader label, the Theme line, the search words. The Theme row in Settings holds four answers; check it at the Small phone width and at Extra large text.
- `src/screens/routes/_layout.tsx`: NativeWind's and the page's colour scheme take only light or dark, so Mordor maps to dark there.
- `src/screens/kit/palette.js` and `.d.ts`: `palettes.mordor`; `src/ui/tokens.ts`: its table tokens and their solid twin.
- Scripts that name the themes: `scripts/browser/` (`--mordor` for `pnpm browser shot`), `scripts/checks/a11y-web.ts`, `scripts/showcase/`.

Exit: the theme can be picked, every screen draws with Mordor's tokens over the Ringwraith fog, and the theme tests of section 2 pass.

## 2. Every branch on the theme

A branch that asks "is this Light" is right as it is. A branch that asks "is this Dark" by name is wrong for a third theme: make it ask for `depth`, or for the thing it needs.

- By name, to change: `src/screens/art/art.tsx` and `art.canvaskit.tsx` (the hero veil), `src/screens/feats/picture.tsx` (the bone-edged pictures), `src/screens/feats/sheet.tsx` and `src/screens/feats/share/` (the `night` flag), `src/screens/history/rows.tsx`, `src/screens/kit/chrome-marks.tsx` (the chip tones, held per palette), `src/play/spotlight/held-layer.tsx` and `layer.native.tsx` (the stage's tokens), `src/play/chrome/setting-row.tsx` (the Moving fog line).
- Literals that assume Ringwraith: `FEAT_SEAT_DARK` and the parchment's burnt rim in `src/ui/surfaces.ts`, the gauge's ash and ember and the flash in `src/play/spotlight/`, `desktop/main.ts` (the window's ground).
- Parchment differs by theme for the first time. The splash keeps the Ringwraith paper (`app.json` must match it), so the splash reads `palettes.dark`.
- The share card's Look (`src/campaign/feats/share/`) is its own light and dark choice and does not change.
- Tests that loop over the themes take the third: `src/screens/kit/play-tokens.test.ts`, `contrast.test.ts`, `focus-ring-contrast.test.ts`, `colour-vision.test.ts`, `global-css.test.ts`, `src/ui/surfaces.test.ts`, `src/ui/display-prefs.test.ts`, `src/ui/theme.test.ts`.

Exit: no file outside the palette, the tokens and the scenes holds a Mordor colour, and `grep` finds no `=== "dark"` on a theme name.

## 3. Backdrops with no fog

`src/screens/art/backdrop-scenes.ts` gains the Mordor scenes, each with `fog: []`. `Scene` gains two layers: `picture` (a bundled picture that covers the screen) and `embers` (how many, where they start, how fast they rise). Both backdrops draw them: Skia on a phone (`backdrop.native.tsx`), CSS on the web (`backdrop.tsx`). The seven scene names stay; no screen picks a new one.

| Scene | Picture | Embers |
| --- | --- | --- |
| moon, hero, path, calm | The plain | A few, from the lower half |
| ember | The ember: an angry glow high on the left | More |
| victory | The victory: the fire dies and a pale light breaks behind the outcome word | Few |
| table | The table (section 4) | None |

- **Shapes**: each menu picture has a portrait and a landscape render; the screen takes the one nearer its shape and covers itself with it. Bundle them as WebP at the sizes the largest phone, tablet and desktop window need, and measure what they add to the app.
- **Colour**: grade each picture so its darkest rock is `night` and nothing in it is a neutral grey.
- **The hero veil** (`heroVeil.mordor`) is nothing: the scenario's picture falls to the ground as it does on Rivendell's `hero` scene.
- **Embers** are drawn by the app, never in the picture, so the loop has no jump. They run under the gate the fog has (`src/screens/art/backdrop-drift.ts`): Reduce motion, the setting, an idle player and low power each hold them. The setting keeps its key (`fogDrift`), so no save changes; its title becomes "Moving background" and its line says what moves in each theme.
- **Reading pages** keep the scrim (`READING_SCRIM`). Check bone, muted, accent and danger at 4.5:1 over the brightest part of each picture, with and without the scrim, as the fog's crest is checked now. Darken the picture where a pair fails; do not move the words.
- **Cost**: a still picture draws once. Measure the frame time of the embers on the web build before and after, as `.claude/rules/code-standards.md` (Making a change) says.

## 4. The table's ground

The `table` scene: one landscape picture, covering the table from its top edge. The Eye is no wider than the phase rail's middle word and sits above it; a test holds the rail's words at 4.5:1 on what is under them. The glow stays in the top third, so the threat dial, the red rings and the cards read on dark rock. Nothing under the cards moves. A table wider or taller than the picture keeps the Eye at the top centre and lets the sides fall to `felt`.

## 5. The combat spotlight

The stage is always dark and draws with the Dark tokens on every theme. On Mordor it draws with Mordor's tokens, and the black fog goes (`src/play/spotlight/fog.ts`, `fog.native.tsx`): the dark closes in as the Eye's pupil, a tall lens with fire on its rim that is clear over the cards, and the fog bank at the cards' feet is a bed of embers on the clock the bank has (`fogT` in `beats.ts`). The beats and their times do not change.

## 6. Docs and pictures

- `docs/design-system.md`: Direction, Color, Backdrops, Settings; `docs/design-system-table.md`: Spotlight, Overview; `docs/design-system-feats.md`: The picture and its seat. Each states three themes.
- `README.md` (Two themes becomes Three themes, with Mordor's pictures from `scripts/showcase/`, and a line that says the Mordor backdrops are generated pictures), `ACCESSIBILITY.md` (Reduce motion holds the moving background).
- `PRIVACY.md` does not change: the theme is one more value of a setting that is stored now.

## Checks

`pnpm lint`, `pnpm typecheck` and the theme tests after each section; `pnpm browser shot --mordor` on Campaigns, Settings, a briefing, the table (`--fixture`) and a resolution after sections 1, 3, 4 and 5; `ux` on the screens and `reviewer` on the diff at the end. No engine file, golden or `data/` file changes.
