# Small phones

The app is fitted to the smallest phones: 320x568 in portrait, 568x320 for the table (user instruction, 2026-12-22). What counts as a small phone is in `docs/design-system.md` (Small phones); for the table it is a window under 380 points tall. Small stays the size a phone starts at. The sizes and the check are in `docs/agents/screen-standards.md` (Every window size, on every change); the text floor is in `docs/design-system.md` (Type). Each step below is a pull request of its own, for small phones only unless it says otherwise, and adds its screens to `pnpm test small`.

## Table

Not built.

- The four piles leave the characters' row and are drawn as counts.
- A character takes a step of 47 points or more, its stats on a strip at 12 points. Full cards stays the default look.
- The words and numbers the canvas draws, and the words that shrink to fit on iOS and Android, keep the text floor.
- The command column takes 26% of the width in place of 30%.
- The menu is in two columns.
