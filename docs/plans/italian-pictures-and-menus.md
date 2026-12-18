# Plan: Italian card pictures and Italian menus

The pictures and the menu words are built (`docs/architecture.md`, Language pictures on every platform and Menu words). These points stay open.

## Open for the user

- **Who reviews the Italian.** A native speaker reads the Italian menus once. Check first: the glossary's "aggiunta" for attachment (the Italian edition may print "Connessione"), and "tappa" for a quest stage.
- **The credit's wording**, from the owner of the picture server (`ITALIAN_CREDITS`).

## Still English on purpose

- The engine's rule windows and step notes (`src/play/phases/rail.ts` and the choice sheets the menu-words allow-list names), the table's zone labels (Deck, Discard, Encounter) and the seat name "Player N". Moving them is a separate change.
- The Cards tab notes "From X" and "Stage N · N quest points" (`questNote`, `givenNote`).
