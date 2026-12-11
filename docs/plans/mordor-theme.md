# Plan: the Mordor theme

A third theme beside Ringwraith and Rivendell (user request, 2026-12-11). Black stone, and red in every tone; the Eye's fire is the accent. It has no fog: the screens, the table and the combat spotlight each get a ground of their own. Every screen and the table change with it, as they do between the two themes there are.

The proposals are on a design canvas, private to the user (`Mordor theme proposals`): the palette, every control, three menu backdrops, three board grounds and the spotlight. The sections below are written for an orchestrator to run in order. Section 3 waits for the user's choice.

## Open decisions

- **Menu backdrop**: A, the Lidless Eye under the title; B, ash and embers; C, the Cracks of Doom. Agent recommendation: A.
- **Board ground**: A, the plain of Gorgoroth; B, under the Eye; C, the river of fire. Agent recommendation: C, since it is the quietest ground under the cards and its seam marks the two sides.
- **The Eye opens with threat** (board B, or A and C with a small Eye above the rail). Not in this plan unless the user asks.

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

`src/screens/art/backdrop-scenes.ts` gains the Mordor scenes, each with `fog: []`, and `Scene` gains the layers the chosen proposal needs. Both backdrops draw them: Skia on a phone (`backdrop.native.tsx`), CSS on the web (`backdrop.tsx`). The seven scene names stay; no screen picks a new one.

- **A, the Eye**: one layer, `eye` (its centre, width, how far it is open, its glow and the cone of light under it). A scene places it: high and right for `moon`, low and left for `path`, almost shut for `calm`, shut for `victory`. The hero veil (`heroVeil.mordor`) is the Eye under the title.
- **B, ash and embers**: a horizon glow and two particle fields.
- **C, the Cracks of Doom**: fissures as path data, made once from a seed, drawn as a blurred red stroke under a thin pale one.
- **Motion** runs under the gate the fog has (`src/screens/art/backdrop-drift.ts`): Reduce motion, the setting, an idle player and low power each hold it. The setting keeps its key (`fogDrift`), so no save changes; its title becomes "Moving background" and its line says what moves in each theme.
- **Reading pages** keep the scrim (`READING_SCRIM`): check bone, muted, accent and danger at 4.5:1 over the brightest part of each scene, as the fog's crest is checked now.
- **Cost**: a still scene draws once. Measure the frame time of the moving layers on the web build before and after, as `.claude/rules/code-standards.md` (Making a change) says.

## 4. The table's ground

The `table` scene of section 3, with the chosen board ground: the enemy's side hot, the fellowship's side dark, and no zone boxes. The cards sit on it, so nothing bright lies under a card's text, and nothing under the cards moves sideways.

## 5. The combat spotlight

The stage is always dark and draws with the Dark tokens on every theme. On Mordor it draws with Mordor's tokens, and the black fog goes (`src/play/spotlight/fog.ts`, `fog.native.tsx`): the dark closes in as the Eye's pupil, a tall lens with fire on its rim that is clear over the cards, and the fog bank at the cards' feet is a bed of embers on the clock the bank has (`fogT` in `beats.ts`). The beats and their times do not change.

## 6. Docs and pictures

- `docs/design-system.md`: Direction, Color, Backdrops, Settings; `docs/design-system-table.md`: Spotlight, Overview; `docs/design-system-feats.md`: The picture and its seat. Each states three themes.
- `README.md` (Two themes becomes Three themes, with Mordor's pictures from `scripts/showcase/`), `ACCESSIBILITY.md` (Reduce motion holds the moving background).
- `PRIVACY.md` does not change: the theme is one more value of a setting that is stored now.

## Checks

`pnpm lint`, `pnpm typecheck` and the theme tests after each section; `pnpm browser shot --mordor` on Campaigns, Settings, a briefing, the table (`--fixture`) and a resolution after sections 1, 3, 4 and 5; `ux` on the screens and `reviewer` on the diff at the end. No engine file, golden or `data/` file changes.
