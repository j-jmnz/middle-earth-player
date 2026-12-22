# Small phones

The app is fitted to the smallest phones: 320x568 in portrait, 568x320 for the table (user instruction, 2026-12-22). A small phone is a window under 700 points tall in portrait, or under 380 in landscape. Small stays the size a phone starts at. The sizes and the check are in `docs/agents/screen-standards.md` (Every window size, on every change); the text floor is in `docs/design-system.md` (Type). Each step below is a pull request of its own, for small phones only unless it says otherwise, and adds its screens to `pnpm test small`. The goal of the lists: the first item starts in the top 40% of the window.

## Lists

Not built.

- The head is one line: History and Feats are icon buttons beside the gear.
- One row of controls: Search and Filter. Sort order, sphere, type, In deck and the grid or list switch are in the Filter sheet, and Filter shows how many are on.
- A History card names a run's heroes once: not in its head when the run's faces under it are the same heroes.
- Screens: Scenarios, Decks, Cards, Adding cards, Hero choice, Card pool.

## Briefing and path

Not built.

- The briefing's scene is 210 points tall. Each seat is one row that opens the deck list. The bar gives one reason, not three lines.
- The campaign path has a start button at its foot. The Next stop still starts the scenario.

## Table

Not built.

- The four piles leave the characters' row and are drawn as counts.
- A character takes a step of 47 points or more, its stats on a strip at 12 points. Full cards stays the default look.
- The words and numbers the canvas draws, and the words that shrink to fit on iOS and Android, keep the text floor.
- The command column takes 26% of the width in place of 30%.
- The menu is in two columns.
