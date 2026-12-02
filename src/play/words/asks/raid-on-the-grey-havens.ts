import type { Ask } from "../asks.ts";

// The choice words of Raid on the Grey Havens, one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario raid-on-the-grey-havens --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=raid-on-the-grey-havens` prints each sentence.
// The Nightmare deck's choices: each player's own search at the Setup is owned; the first player answers for the group (the Burning Tower's characters, the Raider that gets a resource), the defending player picks the Aflame location of Infiltration.
export const ASKS: Readonly<Record<string, Ask>> = {
  // 904801:A:3 (Setup): each player in turn searches the encounter deck for a different unique location and adds it to the staging area.
  "904801:forced:1 @1.0 SearchMove": { owned: true, note: "Setup: search the encounter deck for a unique location, different from the ones found before, and add it to the staging area.", verb: "Add" },

  // 904809:A:3 (Forced, after damage is placed on Burning Tower): the first player chooses X different characters, any player's; each takes 1 damage.
  "904809:forced:1 @0.0 Pick": { note: "Burning Tower: the first player chooses a character, any player's, to take 1 damage. Each choice is a different character, one for each damage on Burning Tower.", verb: "Assign" },

  // 904810:A:2 (Shadow): the defending player deals 2 damage to an Aflame location in play, or the attacker makes an additional attack.
  "904810:shadow:1 @0 attack": { label: "The attacking enemy makes an additional attack after this one" },

  // 904811:A:1 (When Revealed): the resources taken from the heroes are spread as evenly as possible among the Raiders in play or set aside, the first player choosing which gets each.
  "904811:whenRevealed:1 @0 SpreadHeroResources": { note: "Infiltration: choose a Raider to receive the next resource taken from the heroes. They are spread as evenly as possible among the Raiders in play or set aside.", verb: "Give" },

  // 904811:A:2 (Shadow): the damage of a defended attack goes to an Aflame location in play the defending player picks.
  "904811:shadow:1 @0 Pick": { owned: true, note: "Infiltration's shadow: choose the Aflame location in play that takes the damage of this attack instead of the defending character.", verb: "Burn" },
};
