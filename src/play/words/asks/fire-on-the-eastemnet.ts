import type { Ask } from "../asks.ts";
import { ELIMINATED, ELIMINATES_OWNER } from "../asks-conditions.ts";
import { ELIMINATION_LEVEL } from "../../../rules/core/eliminate.ts";

// The choice words of Fire on the Eastemnet (oaths-of-the-rohirrim part 5), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario fire-on-the-eastemnet --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=fire-on-the-eastemnet` prints each sentence.
// A capture moves every steed of the enemy to Captured Steeds, then one steed from Wild Steeds to the enemy (alep.capturing-steeds). When Wild Steeds holds fewer steeds than there are enemies, the first player chooses the order, one enemy at a time (the enemies still owed are marked), so the last steeds go to the enemies chosen first.
const ORDER_NOTE = (what: string): string => `Choose the enemy that captures next: it takes a steed from Wild Steeds first. ${what}. Wild Steeds holds too few steeds for every enemy.`;
// A row's label is its short form, about 50 characters; its detail says the whole sentence (docs/design-system-table.md, Choice tray, Plain words).
const CAPTURE_LABEL = "Capture: its steeds to Captured Steeds, 1 from Wild Steeds";
const CAPTURE_ITSELF = { label: CAPTURE_LABEL, detail: "{attacker} captures its steeds: they move to Captured Steeds and it takes 1 steed from Wild Steeds" } as const;
const RAISE_2 = ELIMINATES_OWNER(ELIMINATED(2, ELIMINATION_LEVEL));

export const ASKS: Readonly<Record<string, Ask>> = {
  // 300045:whenRevealed:1 (Crimson Banner, dealt here as in The Horse-lords' Ire): the same entry.
  "300045:whenRevealed:1 @0 Pick": {
    owned: true,
    note: "Crimson Banner: choose the non-unique Orc enemy in play with the highest engagement cost. Crimson Banner attaches to it.",
    verb: "Attach",
  },
  // 302054:forced:2 (Morgahk), 302055:travel:1 (Shores of Anduin), 302070:forced:1 (To the River!, stage 3B): each enemy in the staging area captures its steeds, in the first player's order when Wild Steeds runs short.
  "302054:forced:2 @0 CaptureSteeds": { owned: true, note: ORDER_NOTE("Morgahk destroyed a character, so each enemy in the staging area captures its steeds"), verb: "Capture" },
  "302055:travel:1 @0 CaptureSteeds": { owned: true, note: ORDER_NOTE("Travel to Shores of Anduin: each enemy in the staging area captures its steeds"), verb: "Capture" },
  "302070:forced:1 @1 CaptureSteeds": { owned: true, note: ORDER_NOTE("To the River!, end of the round: each enemy in the staging area captures its steeds"), verb: "Capture" },
  // 302056:forced:1 (White Mountain Beastmaster): after it engages you, it makes an immediate attack or captures its steeds.
  "302056:forced:1 @0 attack": { label: "Immediate attack against you", detail: "White Mountain Beastmaster makes an immediate attack against you" },
  "302056:forced:1 @0 capture": { label: CAPTURE_LABEL, detail: "White Mountain Beastmaster captures its steeds: they move to Captured Steeds and it takes 1 steed from Wild Steeds" },
  // 302056:shadow:1 (White Mountain Beastmaster, shadow), 302057:shadow:1 (Orc Lookout, shadow): the defending player chooses between the effect and a capture by the attacking enemy.
  "302056:shadow:1 @0 attack": { label: "Another attack after this one", detail: "{attacker} makes an additional attack against you after this one" },
  "302056:shadow:1 @0 capture": CAPTURE_ITSELF,
  "302057:shadow:1 @0 safe": { label: "It cannot take damage this round", detail: "{attacker} cannot take damage until the end of the round" },
  "302057:shadow:1 @0 capture": CAPTURE_ITSELF,
  // 302060:travel:1 (Entwash Crossings): a cost of the travel; the first player's enemy comes from the discard pile only.
  "302060:travel:1 @0 SearchMove": { owned: true, note: "Travel to Entwash Crossings: search the encounter discard pile and choose an enemy to put into play engaged with the first player.", verb: "Engage" },
  // 302062:forced:1 (Pillaged Stables): the first player may raise their threat by 2 to cancel moving a steed to Captured Steeds.
  "302062:forced:1 @1 cancel": { label: "Raise your threat by 2 to cancel the move", detail: "Raise your threat by 2 to cancel moving a steed from Pillaged Stables to Captured Steeds", caution: RAISE_2 },
  "302062:forced:1 @1 capture": { label: "Move 1 steed to Captured Steeds", detail: "Move 1 steed from Pillaged Stables to Captured Steeds" },
  // 302063:forced:1 (Hidden Orc Camp): a steed moves from a non-Camp location, the first player's choice.
  "302063:forced:1 @1 Pick": { owned: true, note: "Hidden Orc Camp, end of the combat phase: choose a non-Camp location with a steed. 1 steed moves from it to Hidden Orc Camp.", verb: "Move" },
  // 302063:travel:1 (Hidden Orc Camp): each player exhausts a character they control.
  "302063:travel:1 @0.0 Pick": { owned: true, note: "Travel to Hidden Orc Camp: choose a ready character you control to exhaust.", verb: "Exhaust" },
  // 302064:whenRevealed:1 (Panicked Horses): a steed moves from Wild Steeds to each enemy in play, the first player choosing who gets them when they run short; with too few enemies in play, search for one.
  "302064:whenRevealed:1 @0 MoveSteeds": { owned: true, note: "Choose the enemy that takes the next steed from Wild Steeds. Panicked Horses: Wild Steeds holds fewer steeds than there are enemies in play.", verb: "Give" },
  "302064:whenRevealed:1 @1 search": { label: "Search for an enemy to add to the staging area", detail: "Search the encounter deck and discard pile for an enemy and add it to the staging area, then shuffle the encounter deck" },
  "302064:whenRevealed:1 @1.search.0 SearchMove": { owned: true, note: "Panicked Horses: fewer enemies are in play than 1 for each player. Search the encounter deck and discard pile, and choose an enemy to add to the staging area. It takes a steed from Wild Steeds.", verb: "Add" },
  // 302066:whenRevealed:1 (Exhausted Pursuit): the first player chooses for all: each enemy in play captures its steeds, or each ready damaged character is exhausted.
  "302066:whenRevealed:1 @1 capture": { label: "Each enemy in play captures its steeds" },
  "302066:whenRevealed:1 @1 exhaust": { label: "Exhaust each ready damaged character", detail: "Exhaust each ready damaged character, every player's" },
  "302066:whenRevealed:1 @1.capture.0 CaptureSteeds": { owned: true, note: ORDER_NOTE("Exhausted Pursuit: each enemy in play captures its steeds"), verb: "Capture" },
  // 302066:shadow:1 (Exhausted Pursuit, shadow): exhaust a damaged character you control.
  "302066:shadow:1 @0 Pick": { owned: true, note: "Shadow of Exhausted Pursuit: choose a ready damaged character you control to exhaust.", verb: "Exhaust" },
  // 302067:forced:1 (Expanded Search): after an enemy is engaged, the first player chooses: a steed moves to Captured Steeds, or that enemy gets +3 Attack until the end of the round.
  "302067:forced:1 @1 move": { label: "Move 1 steed from Wild Steeds to Captured Steeds" },
  "302067:forced:1 @1 attack": { label: "The engaged enemy gets +3 Attack", detail: "The enemy that was engaged gets +3 Attack until the end of the round" },
  // 302068:setup:1 (Poachers in the Night): each player searches the encounter deck for a different enemy and adds it to the staging area.
  "302068:setup:1 @1.0 SearchMove": { owned: true, note: "Poachers in the Night, Setup: search the encounter deck for an enemy that no other player chose. It is added to the staging area.", verb: "Add" },
};
