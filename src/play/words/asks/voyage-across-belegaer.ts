import type { Condition } from "../../../catalog/boundary.ts";
import type { Ask } from "../asks.ts";

// The choice words of Voyage Across Belegaer, one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario voyage-across-belegaer --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=voyage-across-belegaer` prints each sentence.
// The Nightmare deck's choices: the first player answers for the group (Sahir's Pursuer, Dreams of Numenor, the Corsair Warship search), so those sentences are not owned and the sheet adds who chooses; each player's own damage or ship is owned.
// The two looks at the quest deck (904602:B:3, 904603:B:4) are worded by the sea family's words (scenarios/sea.ts), which tell the second question, the order on the bottom, from the first.
const OFF_COURSE: Condition = { kind: "heading", is: "offCourse" };

export const ASKS: Readonly<Record<string, Ask>> = {
  // 904602:A:1 (When Revealed, stage 2A): the first player searches the encounter deck, the discard pile and the victory display for a Corsair Warship.
  "904602:whenRevealed:1 @0 SearchMove": { note: "Corsair Confrontation: search the encounter deck, the discard pile and the victory display for a Corsair Warship to add to the staging area.", verb: "Add" },

  // 904605:A:2 (Forced, end of the encounter phase): the first player engages Sahir's Pursuer, or shifts the heading off-course.
  "904605:forced:1 @0 Choose": { note: "Sahír's Pursuer: the first player either engages it, or shifts the heading off-course." },
  "904605:forced:1 @0 engage": { label: "Engage Sahír's Pursuer" },
  "904605:forced:1 @0 shift": { label: "Shift the heading off-course" },

  // 904606:A:2 (Travel): one player exhausts a ready Ship objective, the first player picks who.
  "904606:travel:1 @0 Pick": { note: "Open Waters: to travel here, choose a ready Ship objective to exhaust.", verb: "Exhaust" },

  // 904608:A:1 (When Revealed): each player exhausts a ready Ship objective he controls or distributes damage among his characters, 4 or 6 off-course.
  "904608:whenRevealed:1 @0.0 Choose": { owned: true, note: "Rogue Wave: you either exhaust a ready Ship objective you control, or assign damage among your characters." },
  "904608:whenRevealed:1 @0.0 exhaust": { label: "Exhaust a Ship objective you control" },
  "904608:whenRevealed:1 @0.0 damage": { label: [{ when: OFF_COURSE, text: "Assign 6 damage among your characters (off-course)" }, { text: "Assign 4 damage among your characters" }] },
  "904608:whenRevealed:1 @0.0.exhaust.0 Pick": { owned: true, note: "Rogue Wave: choose a ready Ship objective you control to exhaust.", verb: "Exhaust" },
  "904608:whenRevealed:1 @0.0.damage.0 AssignDamage": { owned: true, note: "Rogue Wave: assign 4 damage among the characters you control, 1 at a time ({left} left).", verb: "Assign" },
  "904608:whenRevealed:1 @0.0.damage.1 AssignDamage": { owned: true, note: "Rogue Wave, off-course: assign 6 damage among the characters you control, 1 at a time ({left} left).", verb: "Assign" },

  // 904609:A:1 (When Revealed): the first player either sets the heading to Storm or exhausts every ally in play.
  "904609:whenRevealed:1 @0 Choose": { note: "Dreams of Númenor: the first player either sets the heading to Storm, or exhausts every ally in play." },
  "904609:whenRevealed:1 @0 storm": { label: "Set the heading to Storm" },
  "904609:whenRevealed:1 @0 exhaust": { label: "Exhaust every ally in play, the Ship objectives too" },
};
