import type { PickSpec } from "../../../catalog/boundary.ts";
import type { Ask } from "../asks.ts";
import { vengeanceOfMordorAsks } from "../mordor-asks.ts";

// The choice words of Danger in Dorwinion (vengeance-of-mordor part 2), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario danger-in-dorwinion --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=danger-in-dorwinion` prints each sentence.
// The first player answers for the group at the Messenger's Choose and the Secret Cultist's tie; each player's own cost choice (the Backstabber's engage, the Overwhelmed shadow, the Disappearances shadow, the Setup search) is owned. Row labels stay short so they do not cut on a phone in landscape.
// A raise that can take a player to the elimination level (Sauron Worship lowers it) arms a caution on its row: `raiseEliminates` for the player who raises (no seat: the one asked) or, for the Messenger's raise of every player, each seat at the raise of the active location's Threat read now.
// The ally in play with the highest Attack, the cards the Secret Cultist's Pick offers when several tie (21039:A:1).
const HIGHEST_ALLY: PickSpec = { type: "ally", control: "any", highestAttack: true };

export const ASKS: Readonly<Record<string, Ask>> = {
  ...vengeanceOfMordorAsks("21040", "21042", "21044", "21047"),
  // 21038:A:2 (Shadow): the defending player discards an attachment they control.
  "21038:shadow:1 @0 Pick": { owned: true, why: "shadow effect.", note: "Choose an attachment you control to discard.", verb: "Discard" },

  // 21039:A:1 (When Revealed): attach to the ally in play with the highest Attack; the first player chooses among those tied.
  "21039:whenRevealed:1 @0 Pick": {
    note: "{card}: {tied} allies are tied for the highest Attack ({topAttack}). Choose the one it attaches to. That ally becomes an enemy engaged with its owner.",
    bind: { tied: { count: HIGHEST_ALLY } },
    named: { top: { pick: HIGHEST_ALLY, otherwise: "the same" } },
    verb: "Attach",
  },

  // 21077:A:1 (Setup): each player searches the encounter deck for a different location and adds it to the staging area; each row shows the location's Threat and quest points.
  "21077:setup:1 @0.0 SearchMove": { owned: true, note: "choose a location from the encounter deck, different from the other players' locations, to add to the staging area at Setup.", verb: "Add", rowStats: ["threat", "questPoints"] },
};
