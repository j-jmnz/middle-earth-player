# Screen standards

Every agent that changes what a screen draws (`src/screens`, `src/play`, `src/ui`, the design system) follows these, and so does a reviewer that judges one. `docs/design-system.md` (Standards, Tablets, Navigation) owns the layout and its numbers; this file is the checklist for a change. A breach is a finding.

## Every window size, on every change

A change to a screen is designed and checked for every window it can be drawn in, not only the one the task names (user instruction, 2026-12-21). A fix asked for on a phone is looked at in a wide window too, and a fix for a wide window on a phone.

| Window | Logical width | Shot at |
| --- | --- | --- |
| compact, the smallest phones | 320 to 375 points wide | 320x568, 360x640, 375x667 |
| compact | under 600 | 390x844 |
| medium | 600 to 839 | 700x900 |
| expanded | 840 to 1199 | 1000x800 |
| expanded, `large` | 1200 and up | 1280x800, 1440x900, 1920x1080 |

- 320x568 is the smallest window the app supports, and 568x320 the smallest table, with 640x360 and 667x375 (user instruction, 2026-12-22). `pnpm test small` opens the fitted screens at these sizes and fails on a text under 11 points, a word broken inside itself, a text past the window's side, a main button cut or covered in the first window, or a list whose first item starts under the top 40%. A screen fitted to them joins its list (`scripts/checks/small-phone.ts`).
- A branch that changes what a phone draws on purpose says so in a commit body line, `Phone-change: <reason>`, or the phone-bundle check fails (`docs/architecture.md`, Screens).
- Before the first edit, say what the changed piece draws in each row. "The same" is an answer only after a look at it.
- A shared piece (a kit component, a row, a sheet, a bar) is used by screens the task did not name: find its call sites and check one of each kind.
- A change for wider windows leaves the compact window as it was, and the reverse, unless the task says otherwise. Shoot 390x844 before the first edit and after the last and compare the PNGs.
- A short window (under 480 points high, `isShortWindow`) and the widest one (1920) are where a layout breaks first: look at both.

## Lay out for the room

- Ask the width, never the device: `useSizeClass()` (`size`, `rail`, `large`, `short`) and the helpers in `src/ui/size-class.ts`. No `Platform.OS` test to pick a layout, and no new breakpoint number in a screen.
- A piece inside a pane or beside the rail or sidebar has less room than the window. Decide from its measured width (`useGridWidth`, `columnsFor`, `paneWidths`), not from the window's class.
- More room shows more, not bigger: more columns of the same tile, a second pane for the screen's second job, a detail beside its list. A tile, a row or a control does not grow with the window.
- Split into two columns only when the main one keeps its minimum (`split-columns.ts`); else keep one readable column.
- Text stays in a reading column (`READABLE`). A row does not put its words at one edge and its value a screen away from them.
- Content starts at one left edge (`PAGE_INSET`) on every screen; a floating sheet stays centred (`docs/design-system.md`, Tablets).
- A horizontal strip of chips or tabs that scrolls on a phone wraps onto lines outside compact. Nothing is cut at a pane's edge.

## Controls keep their size

A control that fills the width in a compact window does not fill it in any wider one (user instruction, 2026-12-21).

- Outside compact a button is as wide as its words (with its minimum), and a group of them is at most `ACTION_GROUP` wide. This holds in an `ActionBar`, a sheet, a dialog, an empty state and a pane.
- A `Segmented`, a search field or a picker is sized to its options or capped; `stretch` is for compact.
- A control sits at the start edge, next to what it acts on, with its error or help line beside or under it. It is not pinned to the far edge of a wide window or centred under an empty page.
- Fix the shared component when it causes the width, then each call site that still stretches it (`w-full`, `self-stretch`, `flex-1`, a stretching parent).
- Every target stays 44 points (`docs/design-system.md`, Standards), and a layout change never moves a control under another one or off the window.

## Pointer and keyboard

- Nothing is reachable by hover alone or by a drag alone: a click and a key do the same.
- A focused control shows its ring; Escape and Back close what they close today.
- Words the player reads fit in the longest language's catalogue at each size.

## What a change keeps

- Every testID, route and deep link, Back, the haptics and the table's kept behaviours (`.claude/rules/code-standards.md`, Making a change).
- The phone files and the phone bundle, unless the task is for every platform (`docs/architecture.md`, Screens).

## Check and report

- Shoot each changed screen with `pnpm browser shot <route> --size <w>x<h>` at the sizes of the table (`docs/development.md`, Checking a screen in a browser), in its states: empty, one item, many, an error line, a sheet open.
- Read every PNG. Look for: a control or tile stretched across the window or a pane; a line of text wider than the reading column; an empty half of the window beside a narrow column; content cut, wrapped badly or overlapping; a second scrollbar; a different left edge from the screen before it; a primary button far from what it acts on.
- A new layout number or helper gets a pure test beside it (as `src/ui/size-class.test.ts`).
- The report names the sizes shot, gives the PNG paths, as `.claude/rules/agent-standards.md` says of a UI change, and lists what was seen and not fixed.
