import type { Ask } from "../asks.ts";
import { ANY_SEAT_ELIMINATED, ELIMINATED, ELIMINATES_ANY, ELIMINATES_OWNER, type When } from "../asks-conditions.ts";
import { ELIMINATION_LEVEL } from "../../../rules/core/eliminate.ts";

// The choice words of The Horse Lord's Ire (oaths-of-the-rohirrim part 3), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario the-horse-lords-ire --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=the-horse-lords-ire` prints each sentence.
// A Mount held by an enemy is a guarded objective the players do not control; on stage 3 (300093:B:3) it loses the game, so each branch that attaches one there asks twice and the second tap names the loss.
const STAGE_3: When = { kind: "stageIsCurrent", code: "300093" };
const MOUNT_LOSS = { when: STAGE_3, text: "Tap again: a Mount held by an enemy loses the game for the players on The Sweeping Tide" };
const RAISE_1 = ELIMINATES_OWNER(ELIMINATED(1, ELIMINATION_LEVEL));
const RAISE_3 = ELIMINATES_OWNER(ELIMINATED(3, ELIMINATION_LEVEL));

export const ASKS: Readonly<Record<string, Ask>> = {
  // 300043:forced:1 (Black Land Scouts): the first player chooses for all: every player raises their threat by 1, or 4 damage is dealt among characters in play.
  "300043:forced:1 @0 raiseThreat": { label: "Each player raises their threat by 1", caution: ELIMINATES_ANY(ANY_SEAT_ELIMINATED(1)) },
  // 300044:forced:1 / shadow:1 (Orcish Horse-butcher): discard an attachment (never a Mount) or raise your threat.
  "300044:forced:1 @0.0 raiseThreat": { label: "Raise your threat by 1", caution: RAISE_1 },
  "300044:shadow:1 @0 raiseThreat": { label: "Raise your threat by 3", caution: RAISE_3 },
  // 300045:whenRevealed:1 (Crimson Banner): attach to the non-unique Orc enemy in play with the highest engagement cost; the first player breaks a tie.
  "300045:whenRevealed:1 @0 Pick": {
    owned: true,
    note: "Crimson Banner: choose the non-unique Orc enemy in play with the highest engagement cost. Crimson Banner attaches to it.",
    verb: "Attach",
  },
  // 300076:shadow:1 (Saddle-slasher, shadow): with a Mount, either attach it to the attacking enemy as a guarded objective or discard the defending character after the attack.
  "300076:shadow:1 @0 attach": { label: "Attach a Mount objective you control to the attacking enemy", caution: MOUNT_LOSS },
  "300076:shadow:1 @0 discard": { label: "Discard the defending character after this attack" },
  "300076:shadow:1 @0.attach.0 Pick": {
    owned: true,
    note: "Shadow of Saddle-slasher: choose a Mount objective you control. It becomes a guarded objective of the attacking enemy, and you no longer control it.",
    verb: "Attach",
  },
  // 300077:forced:1 (Rein-ripper): when it attacks, either attach a Mount objective you control to it or deal it two additional shadow cards.
  "300077:forced:1 @0 attach": { label: "Attach a Mount to Rein-ripper: no extra shadow cards", caution: MOUNT_LOSS },
  "300077:forced:1 @0 deal": { label: "Deal Rein-ripper 2 additional shadow cards" },
  "300077:forced:1 @0.attach.0 Pick": {
    owned: true,
    note: "Rein-ripper attacks: choose a Mount objective you control. It becomes a guarded objective of Rein-ripper, and you no longer control it.",
    verb: "Attach",
  },
  // 300078:whenRevealed:1 (Bridle-biter): it engages the player who controls the most Mount objectives; the first player picks among tied players.
  "300078:whenRevealed:1 @0 EngageSeatWithMost": {
    owned: true,
    // The title is the one line of the sheet always in view: the reason for the choice (the note folds behind the dock's "i" while the hints are on).
    title: "Tied on Mounts: {card} engages",
    note: "Bridle-biter: players are tied for the most Mount objectives they control. Choose which of them it engages.",
    verb: "Engage",
    labels: { "seat:0": "Player 1", "seat:1": "Player 2", "seat:2": "Player 3", "seat:3": "Player 4" },
  },
  // 300083:whenRevealed:1 (Thirst for Horse Blood): each player who controls a Mount reveals an encounter card, or attaches a Mount to the enemy with the highest engagement cost that has no attachment.
  "300083:whenRevealed:1 @1.0 reveal": { label: "Reveal an encounter card" },
  "300083:whenRevealed:1 @1.0 attach": { label: "Attach a Mount objective you control to the enemy with the highest engagement cost and no attachment", caution: MOUNT_LOSS },
  "300083:whenRevealed:1 @1.0.attach.0 Pick": {
    owned: true,
    note: "Thirst for Horse Blood: choose the enemy with the highest engagement cost that has no attachment. You attach a Mount objective to it next.",
    verb: "Choose",
  },
  "300083:whenRevealed:1 @1.0.attach.1 Pick": {
    owned: true,
    note: "Thirst for Horse Blood: choose a Mount objective you control to attach to {picked} as a guarded objective. You no longer control it.",
    verb: "Attach",
  },
  // 300092:whenRevealed:1 (The King's Stallion): Thruk is added to the staging area guarding Felaróf.
  "300092:whenRevealed:1 @4 Pick": {
    note: "The King’s Stallion: Thruk enters the staging area. Choose Thruk. Felaróf is attached to him as his guarded objective.",
    verb: "Choose",
  },
  "300092:whenRevealed:1 @5 Pick": {
    note: "The King’s Stallion: choose Felaróf, the objective Thruk guards. It is not claimed by a player.",
    verb: "Guard",
  },
  // 300093:whenRevealed:1 (The Sweeping Tide): each player chooses 2 enemies of the set-aside Orc-host cards and puts them into play engaged with them.
  // `bare`: the sheet says this sentence alone; the printed When Revealed text (long) is on the quest card beside it, so the three rows fit.
  "300093:whenRevealed:1 @3.1 Choose": {
    owned: true,
    bare: true,
    note: [
      { when: { kind: "firstPlayer" }, text: "The Sweeping Tide: Orc Battalion is one of your 2 enemies. Choose the other set-aside Orc-host enemy to put into play engaged with you." },
      { text: "The Sweeping Tide: choose the first of 2 set-aside Orc-host enemies to put into play engaged with you." },
    ],
  },
  "300093:whenRevealed:1 @3.2 Choose": { owned: true, bare: true, note: "The Sweeping Tide: choose the second of 2 set-aside Orc-host enemies to put into play engaged with you." },
  "300093:whenRevealed:1 @3.1 300042": { label: "Servant of the Eye engages you" },
  "300093:whenRevealed:1 @3.1 300043": { label: "Black Land Scouts engages you" },
  "300093:whenRevealed:1 @3.1 300044": { label: "Orcish Horse-butcher engages you" },
  "300093:whenRevealed:1 @3.2 300042": { label: "Servant of the Eye engages you" },
  "300093:whenRevealed:1 @3.2 300043": { label: "Black Land Scouts engages you" },
  "300093:whenRevealed:1 @3.2 300044": { label: "Orcish Horse-butcher engages you" },
};
