import type { Ask } from "../asks.ts";

// The choice words of the picks the engine asks in the-fate-of-numenor: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario the-fate-of-numenor --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=the-fate-of-numenor` prints each sentence.
// The first player answers for the group at a tie, so those sentences are not owned (the sheet adds who chooses).
export const ASKS: Readonly<Record<string, Ask>> = {
  "11179:campaignSetup:1 @4 TradeDamageForThreat": { owned: true, note: "Campaign Setup: you may deal 1 damage to a character you control to lower your threat by 1. Each character in play is offered in turn.", verb: "Trade" },

  // 904709:A:1 (Forced, after attackers are declared against Guardian of the Golden King): the first player removes attackers until the printed cost of the card looked at is all that is left; they stay exhausted.
  "904709:forced:1 @1 LimitAttackersToPickedCost": { note: "Guardian: choose an attacker to remove, until only as many attack as the printed cost of the card looked at. Removed ones do not ready.", verb: "Remove" },

  // 904711:A:1 (When Revealed): each player removes his committed characters until only as many are left as the printed cost of the card he discarded.
  "904711:whenRevealed:1 @0.1 RemoveCommittedToDiscardedCost": { owned: true, note: "Corrupted Flora: remove a committed character from the quest, until only as many stay as the cost of the card you discarded.", verb: "Remove" },

  // 904712:A:1 (When Revealed): the first player flips a Lost Island in the staging area: its Forced effect resolves as if it were active, or it switches places with the active location.
  "904712:whenRevealed:1 @0 Pick": { note: "Calphon's Folly: the first player chooses a Lost Island in the staging area to flip over. Its Forced effect resolves as if it were active, or it switches places with the active location.", verb: "Flip" },

  // 904706:A:2 (Forced, after Lush Jungle is flipped while active): one decision for all players, the first player has the last word.
  "904706:forced:1 @0 Choose": { note: "Lush Jungle: the first player decides for the group. Every player exhausts each ready hero they control, or Lush Jungle returns to the staging area." },
  "904706:forced:1 @0 exhaust": { label: "Every player exhausts each ready hero they control" },
  "904706:forced:1 @0 return": { label: "Return Lush Jungle to the staging area" },
};
