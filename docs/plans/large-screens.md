# Large screens

A layout pass for windows wider than a phone: the web app, the desktop app and tablets (user request, 2026-12-21). The shared screen files change, so every commit of this work carries `Phone-change: Wide windows get a sidebar and wider layouts on every platform` in its body (user decision, 2026-12-21). An orchestrator runs the sections in order. Delete this file when the work is done; `docs/design-system.md` (Tablets, Navigation) owns the result.

## Settled

- **A phone does not change.** A compact window (under 600 logical points) draws exactly what it draws on `main`. Every new branch is behind `size !== "compact"`, `rail` or `large`.
- **Large is a flag, not a fourth class.** `SizeClass` keeps its three values. `useSizeClass()` gains `large: boolean`, true from 1200 logical points wide (`LARGE_MIN`) when the window is not short. Code that tests `size === "expanded"` keeps working.
- **Width is logical points**: the window over the UI scale, as `src/ui/size-class.ts` does.
- **Room decides, not the class alone.** A pane shows only when the main column keeps 400 points (`MIN_MAIN`, `src/screens/nav/split-columns.ts`). A grid takes its column count from its measured width and a target tile width (`columnsFor`), never a fixed count, so a tile stops growing with the window.
- **A control is as wide as its words** outside compact: no stretched `Segmented`, no search field or button wider than its cap.
- **One left edge.** Outside compact every hub and pushed screen starts its content at the same page inset from the rail or sidebar. No hub centres a 1040 column while another runs full width.
- **Kept exactly**: the table's spotlight gate, skip, Back, haptics, the last move's line, Undo, relaunch replay, every testID that exists, every route, and Back on every pushed screen. The standing decision "the player deck stays hidden; the two-handed peek shows the whole seat" stands: no second seat is drawn beside the first.
- **Words**: a new menu string is a key in every language's catalogue (`docs/architecture.md`, Menu words), and is read in detect mode by the `avoid-ai-writing` skill before its commit.
- **Checks**: `src/play/compiler.test.ts` stays at zero bailouts. Each section shoots its screens with `pnpm browser shot --dark --size <w>x<h>` at 390x844 (must match `main`), 700x900, 1000x800, 1280x800, 1440x900 and 1920x1080, reads the PNGs, and hands back their paths.

## Out of scope

- A second seat on the table, a new card-page route, previous and next on the card page, drag from the pool to the deck.
- Any change to the engine, `data/`, goldens or saves.
- A fourth size class, an "extra-large" class, a setting to turn the sidebar off.

## 1. Shell

- `src/ui/size-class.ts`: `LARGE_MIN` 1200, `SIDEBAR` 200, `isLargeWindow(width, height, scale)`; `use-size-class.ts` returns `large`. Tests in `size-class.test.ts`.
- A sidebar, 200 points plus the left safe inset, replaces the rail when `large`. It is drawn once, in the root layout beside the `Stack` (`src/screens/routes/_layout.tsx`), so it stays on pushed screens. It is not drawn on the three table routes, the `e2e` routes, or before the databases open. The tabs' own rail draws nothing when `large` (`(tabs)/_layout.tsx`, `tab-bar.tsx`, `tab-bar.canvaskit.tsx`).
- Its items, words in the catalogue, each a real link with the tab's testID where one exists: Play (Campaigns, Scenarios, Online tables when online play is live), Build (Decks, Cards, Collection), Reference (Rules), and at the foot History, Feats, Profile, Settings (`settings-open`). The Scenarios item carries the waiting count as the rail does. The current item follows the pathname: a pushed screen lights the item that owns it (a deck lights Decks, a rule lights Rules, a path or briefing lights Campaigns or Scenarios).
- A press on an item goes to its hub or screen and leaves no stack of pushed screens under it (use the router's dismiss-to or navigate as `src/screens/nav/to-tab.ts` does). Back on a pushed screen still works.
- A screen beside the sidebar does not pad for the left safe inset again, as beside the rail.
- The hubs' capsules that the sidebar now holds (History, Feats, Collection, the gear) are not drawn when `large`.
- One left edge: `HubPage`, `HubListPage` (`src/screens/campaign/hub-page.tsx`) and the pushed screens that centre a `readable` or `wide` column (`ScreenScroll`, `Column`, `useListGutter`) start-align outside compact when `rail` or `large`, with one page inset constant. A reading column keeps its 640 cap; it is start-aligned, not centred. Pages that are a floating sheet by design (the log's parchment, the quest gate, resolution, outcome, xp) stay centred.
- `docs/design-system.md` (Tablets, Navigation) states the new class, the sidebar and the one-edge rule.

## 2. Campaigns and Scenarios

- Campaigns: the catalogue grid measures its width; target tile 260 wide, 176 high when `rail`, so four to six show across. Medium keeps three across unless the measure gives more. `OtherRuns` and `LockedTiles` follow the same grid.
- Scenarios: the tile grid takes its columns from its measured width (target 150) in medium and up. The search field is capped at 360 and sits in the header row with the hub's controls when `rail`. `PlayOnlineCard` is one row (its line, Open a table, Join with a code, Public tables) when `rail`, not a tall card.
- Scenarios when `large` and the split has room: a press on a tile selects it and a supporting pane (360 to 440) shows its picture, box, stage chips and a Set up button that goes where the press goes today. A second press, Enter, or the button opens the briefing. Under `large` a press opens the briefing as today.

## 3. Briefing

- Outside compact, Players and Difficulty are a row each: the label, then an unstretched `Segmented`, then the help line.
- The deck chips wrap onto more lines outside compact; no chip is cut.
- The Deal bar's button group is capped at `ACTION_GROUP` and sits at the right pane's start, under the choices, with its error line beside it.
- When `large`, the seat picker shows decks as rows (name, heroes, threat) by default.

## 4. Decks and the deck editor

- Decks hub: the search field is capped at 360 when `rail`. When `large` and the split has room, a press selects a deck and a pane shows `DeckGlance` for it with Edit, Play is not added; a second press or Edit opens the editor. `decks-empty` offers the pre-built decks in place (the four core decks and a link to all), not only a line of text.
- Deck editor, expanded: the grid's columns come from the measured width (target 150), so tiles do not grow.
- Deck editor, `large` with room: one view. The pool (`CardPoolBody adding`), the deck list (`DeckCardList`) and `DeckGlance` with the cost curve and Save show together; "Add cards" and "Done" are not drawn. Under that, the two modes stay.

## 5. Cards and the card page

- The Player cards / Encounter cards switch is unstretched outside compact and sits in the header row.
- When `large` with room, the filters (`PoolFilterSheet`'s content) are a docked column beside the grid, and the Filter button is not drawn. The sphere buttons carry their word beside the symbol there.
- On the web, the pointer resting on a grid card fills the detail pane; a click pins it. The pane's hover content stays while the pointer is on it and Escape clears it.
- Card page, expanded: the picture and the details are one composition, capped at 1100 and start-aligned, with the gap between them `PANE_GAP`. The title is start-aligned with its text.

## 6. Rules and Settings

- Rules: `ListRow` in the rules list is 44 points high when `rail`. When `large` with room: three columns, the books as a list (not covers) with the glossary's letters, the entries, the reading pane at its 640 cap. The search field says it searches every book.
- Settings: outside compact, `SettingChoice` and `ChoiceRow` in the settings pages are one row: title and help at the start, an unstretched control at the end. The table's own settings panel keeps the stacked rows. Quick presets sit above the fold when `rail`.

## 7. Path, History, Profile, Collection, Import

- Path, expanded: Campaign log and Campaign cards are buttons in the right pane under the next-scenario panel, with the log's short form (heroes, fallen heroes, threat, boons, burdens, total) when `large`.
- History: outside compact the tabs are unstretched; when `rail` a row shows date, scenario, mode, result, score on one line.
- Collection: two columns of groups in medium, three when `rail`.
- Deck import: when `rail`, the RingsDB field and the file import are a start column (cap 420) and the pre-built decks a grid beside it.
- Profile: follows the one-edge rule; no other change.

## 8. Table (web and desktop)

- The phase rail names all seven phases when the top bar's middle zone has room for them at the current scale.
- When Fit the table to the window leaves side margins of 300 points or more in total (`src/ui/web/table-fit.ts`), the log (`LogPanel`'s content) is docked in the trailing margin, read-only, and follows the game. The menu's Log row and the last move's line still open the sheet.
- Stop and report, change nothing, if either cannot be done without moving a control the player taps or changing a kept behaviour.

## 9. Controls that fill the width

Runs after section 3 and before section 4, so the later sections build on it. The rule is `docs/agents/screen-standards.md` (Controls keep their size): a control that fills the width in a compact window does not fill it in a wider one (user instruction, 2026-12-21).

- **Buttons** (`PrimaryButton`, `SecondaryButton`, `src/ui/buttons.tsx`): outside compact a button in a column is as wide as its words, with a minimum, and at most `ACTION_GROUP`; a `fill` prop keeps today's stretch. It sits at the start edge on a page and centred in a sheet (`SheetModal` says which). A `dock` button, and one inside `ActionBar`, `PrimaryPlate` or `DealLayout`, keeps the width its parent sets.
- **Segmented** (`src/ui/segmented.tsx`) and `ChoiceRow` (`src/play/chrome/setting-row.tsx` and its web twin): `stretch` fills only in compact; outside it the track is as wide as its options, at most `ACTION_GROUP`. The table's settings and pauses panels are narrow already and keep filling.
- **Own fixes**: the sat-down band's button, the public table's Join, the invite panel's pair and `ButtonPair`, the notice sheet's halves, `PaperChip stretch`, the lobby bar (onto `DealLayout`), `online-fix`, `path-new-campaign` in medium, and the `pool-pile` and `feats-show` rows, whose wrapper must not leave a gap.
- **Left as they are**: the table's dock, panels, quest gate and menu, which are 460 or narrower.
- **Shots**: one page, one sheet and one settings page of each kind at the six sizes, with a phone on its side (844x390) for the table's panels.

## 10. Progression mode

Runs after section 9, on the merge of `origin/main` that brings progression mode in (`src/screens/progression/`, the routes `progression/new` and `progression/[progressionId]`, and its parts on Campaigns, Scenarios, the standalone briefing, the standalone outcome and the deck editor). Its screens follow `docs/agents/screen-standards.md` like every other.

- **The merge** keeps both sides: this plan's layouts and progression's content. A conflict that would change what either does is reported, not decided.
- **The sidebar** marks Campaigns or Scenarios (the hub the mode starts from) while a progression screen is open (`sidebar-items.ts`).
- **The two screens** start at the page inset, keep their text in a reading column, and use the room of an expanded or large window for a second job (the journey's steps beside the step in view, or the list beside its detail) only when the main column keeps its minimum (`split-columns.ts`). Grids take their columns from their measured width.
- **Controls** take the widths of section 9: no call site passes `fill` or a stretching wrapper outside compact.
- **Its parts on the hubs, the briefing and the outcome** sit in the layouts sections 2 and 3 built (the hub's grid and pane, `ChoiceLine`, `DealLayout`).
- **Shots**: both routes and each hub part at the six sizes, in their empty, started and finished states where a fixture or a tap reaches them.
