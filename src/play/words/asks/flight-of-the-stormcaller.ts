import type { Ask } from "../asks.ts";

// The choice words of Flight of the Stormcaller's Nightmare deck (9049), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario flight-of-the-stormcaller --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=flight-of-the-stormcaller` prints each sentence. The first player answers for the group, so those sentences are not owned.
export const ASKS: Readonly<Record<string, Ask>> = {
  // 904903:A:3: the first player either chooses the player who engages Tide-runner (Boarding 1 then resolves), or it goes to the Stormcaller's area and gains surge.
  "904903:whenRevealed:1 @0 Choose": { note: "Tide-runner: {owner} chooses for all the players. Either a player engages it, or it goes to the Stormcaller's area and gains surge." },
  "904903:whenRevealed:1 @0 engage": { label: "Choose a player to engage Tide-runner. Boarding 1 resolves" },
  "904903:whenRevealed:1 @0 area": { label: "Add Tide-runner to the Stormcaller's area. It gains surge" },
  "904903:whenRevealed:1 @0.engage.0 Pick": { note: "Tide-runner: choose the player who engages it. Boarding 1 resolves for that player.", verb: "Engage" },
  // 904905:A:2: X is the progress just placed on Sharp Jetties.
  "904905:forced:1 @0 Choose": { note: "Sharp Jetties: {owner} chooses for all the players. Either remove the progress just placed on it from the current quest, or deal that much damage to each Ship objective." },
  "904905:forced:1 @0 quest": { label: "Remove the progress just placed on Sharp Jetties from the current quest" },
  "904905:forced:1 @0 damage": { label: "Deal that much damage to each Ship objective" },
  // 904908:A:1: the heading option is offered only while the heading can shift off-course.
  "904908:whenRevealed:1 @1 Choose": { note: "Sahír's Getting Away!: {owner} chooses for all the players. Either shift the heading off-course, or add 8 Threat to the staging area until the end of the phase." },
  "904908:whenRevealed:1 @1 heading": { label: "Shift the heading off-course" },
  "904908:whenRevealed:1 @1 threat": { label: "Add 8 Threat to the staging area until the end of the phase" },
};
