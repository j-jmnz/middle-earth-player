# Plan: Starting resources at an online table

The Starting resources house rule is built for solo and two-handed games: the setting, the briefing switch, the engine, the saves, the runs and the lists (`docs/brief.md`, Core round; `docs/design-system.md`, Settings and Briefing). What is open is the online table. Until then an online table deals the printed number, and the briefing shows no switch with Online chosen (`useStartingResources` in `src/screens/briefing/starting-resources.ts` takes the online flag).

## Decisions

- **Easy and Normal** (user instruction, 2026-12-21). Both difficulties take the choice. Nightmare takes none.
- **A notice when the setting is turned on** (user instruction, 2026-12-21). It says that this is a house rule and that it could break the game experience the designers intended.
- **Feats stay earned** (user instruction, 2026-12-21). A house rule number stops no feat.
- **Online play in the same branch** (user instruction, 2026-12-21). The host's number is a part of the room's difficulty: the waiting room shows it before Ready and a public table's row shows it, so no player joins such a table without knowing.
- **A house rule, off by default and chosen for each game** (agent recommendation). A table with the printed number sends nothing new.

## Online tables

Not built. The design:

- `OpenSpec` gains an optional `startingResources`, sent only for a house rule table (`isHouseRule`, `src/catalog/scenario-data.ts`).
- `RoomView` carries it behind a new capability word, as `docs/architecture.md` (Room server, Protocol) says. The room refuses a connection without the word at a house rule table, as it does for `masterBurglar`, so an older app never deals another number.
- The account server gains a `rooms` column with a migration and carries the number through the room desk, the lobby, the preview and the public list, behind the same capability handling.
- The client carries it through `onlineLoadout`, the waiting room (shown before Ready) and the public table row. The difficulty filter treats it as its difficulty.
- The standalone briefing with Online chosen shows the switch again and sends the number (`useStartingResources` then takes no online flag). `PRIVACY.md` changes only if the number is sent somewhere it was not (the room is the new place).
- Tests: the room refuses a house rule table to a connection without the word; a table with the printed number is unchanged; the two seats deal the same number.
