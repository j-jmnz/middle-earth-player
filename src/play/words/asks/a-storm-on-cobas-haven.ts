import type { Ask } from "../asks.ts";

// The choice words of the picks the engine asks in a-storm-on-cobas-haven: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario a-storm-on-cobas-haven --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=a-storm-on-cobas-haven` prints each sentence.
// The first player answers for the group at a tie, so those sentences are not owned (the sheet adds who chooses).
export const ASKS: Readonly<Record<string, Ask>> = {
  "11214:whenRevealed:1 @1 TakeCardFromCollection": { note: "{card}: take Gandalf (Core Set) from the players' collections and put him into play under any player's control, ignoring uniqueness.", verb: "Take" },

  // The Cobas Haven Nightmare (9053).
  "905302:action:1 @0 Pick": { owned: true, note: "Aearlang: choose a hero to ready. Any player may use this action.", verb: "Ready" },
  "905303:action:1 @0 Pick": { owned: true, note: "Docks of Dol Amroth: choose a Ship objective to heal 2 damage. Any player may use this action.", verb: "Heal" },
  "905305:forced:1 @0 damage": { label: "Deal 3 damage to a Ship objective you control" },
  "905305:forced:1 @0 attack": { label: "Fang of Sahír makes an immediate attack against you" },
  "905305:forced:1 @0.damage.0 Pick": { owned: true, note: "Fang of Sahír: choose the Ship objective you control that takes 3 damage.", verb: "Damage" },
  "905308:forced:1 @0 Pick": { note: "War-torn Waters: choose the unguarded objective in the staging area it guards from now on.", verb: "Guard" },
  "905309:whenRevealed:1 @0 AttachSelf": { note: "Broken Rudder: the first player chooses the Ship objective it attaches to. Each Wheel symbol they shift on-course then deals that Ship objective 1 damage.", verb: "Attach" },
  "905309:forced:2 @0 AttachSelf": { note: "Broken Rudder: the first player chooses a Ship objective committed to the Sailing test that discarded it, and it attaches to that Ship objective.", verb: "Attach" },
  "905309:action:1 @0.0 Pick": { owned: true, note: "Broken Rudder: choose a ready character you control to exhaust. Exhausting 3 characters discards it.", verb: "Exhaust" },
  "905310:whenRevealed:1 @0 AttachSelf": { note: "Grappled!: the first player chooses the Ship objective it attaches to. That Ship objective cannot ready.", verb: "Attach" },
  "905310:shadow:1 @0 AttachSelf": { note: "Grappled!: it attaches to the defending Ship objective, which cannot ready.", verb: "Attach" },
  "905310:action:1 @0.0 Pick": { owned: true, note: "Grappled!: choose a ready character you control to exhaust. Exhausting 3 characters discards it.", verb: "Exhaust" },
};
