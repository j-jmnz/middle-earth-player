import type { Ask } from "../asks.ts";

// The choice words of Challenge of the Wainriders (vengeance-of-mordor part 6), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario challenge-of-the-wainriders --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=challenge-of-the-wainriders` prints each sentence.
// Not worded here: the cards of the shared Vengeance of Mordor encounter sets (21017 Easterling Captain, 21019 Easterling Horse, 21029 Heart of Fangorn's cap), which the shared asks file of the set words.
// A racing test is asked of the first player alone ("exhaust a ready character"): its sentence names the stat that is X, the result counted and the results needed now (`{need}`, read from the table), so the sheet is never a bare "Choose".
const CHAMPION_PICK: Ask = { note: "{card}: choose Wainrider Champion. It attacks each engaged player. With no attack, damage equal to its Threat goes on The Wainriders' stage.", verb: "Choose" };

const STAT = { willpower: "Willpower", attack: "Attack", defense: "Defense" } as const;
const racing = (stat: keyof typeof STAT, result: "STRAIGHT" | "TURN", why: string): Ask => ({
  why,
  note: `Racing ${STAT[stat]} test: the first player exhausts 1 ready character they control. X is its ${STAT[stat]}: discard the top X encounter cards. Each one that shows ${result} or WILD counts. {need} needed now (1, plus 1 for each stage done this round and for each Ravine Ledge in the staging area).`,
  verb: "Exhaust",
});

export const ASKS: Readonly<Record<string, Ask>> = {
  // 22068:A:1 (When Revealed): the first player chooses: 3 damage on The Wainriders' stage, or Chariot Driver attacks the first player.
  "22068:whenRevealed:1 @0 Choose": { owned: true, why: "it was revealed.", note: "Either place 3 damage on The Wainriders' stage, or {card} attacks you now." },
  "22068:whenRevealed:1 @0 damage": { label: "Place 3 damage on The Wainriders' stage" },
  "22068:whenRevealed:1 @0 attack": { label: "{card} attacks {owner} now ({attack} Attack)", bind: { attack: { stat: "attack", of: "self" } } },

  // 22071:A:2 (Forced after Crowded Track becomes the active location): each player searches the encounter deck and discard pile for an enemy and adds it to the staging area.
  "22071:forced:1 @0.0 SearchMove": { owned: true, why: "it became the active location.", note: "Search the encounter deck and discard pile: choose an enemy to add to the staging area. The encounter deck is shuffled afterward.", verb: "Add", rowStats: ["threat", "engagementCost"] },

  // 22072:A:2 (Travel): the first player makes a racing Attack test that needs 1 TURN result.
  "22072:travel:1 @0 RacingTest": racing("attack", "TURN", "travel cost."),

  // 22073:A:3 (When Revealed): attach to a non-unique Easterling enemy without a Wainrider Chariot; the first player chooses.
  "22073:whenRevealed:1 @0 Pick": { owned: true, note: "Choose 1 non-unique Easterling enemy with no Wainrider Chariot to attach {card} to. It gets +1 Attack. Its attack damage beyond a character's hit points goes on The Wainriders' stage.", verb: "Attach", rowStats: ["threat", "engagementCost"] },

  // 220730:A:1 (When Revealed): Wainrider Champion attacks each engaged player; with no attack made, damage equal to its Threat goes on The Wainriders' stage.
  // Both Picks are the same object in the record, so one sentence words both: the first attacks each engaged player, the second places its Threat as damage when no attack was made.
  "220730:whenRevealed:1 @0.0 Pick": CHAMPION_PICK,
  "220730:whenRevealed:1 @1 Pick": CHAMPION_PICK,

  // 22075:A:1 (Setup): the first player adds Wainrider Champion; each other player adds a different location to the staging area.
  "22075:setup:1 @2.0 SearchMove": { owned: true, note: "choose a location from the encounter deck, different from the other players' locations, to add to the staging area at Setup.", verb: "Add", rowStats: ["threat", "questPoints"] },

  // The racing tests of the six race stages (their B:2 lines): the stat that is X, the result counted.
  "22075:forced:1 @0 RacingTest": racing("defense", "STRAIGHT", "its stage was defeated."),
  "22076:forced:1 @0 RacingTest": racing("attack", "STRAIGHT", "its stage was defeated."),
  "22077:forced:1 @0 RacingTest": racing("willpower", "TURN", "its stage was defeated."),
  "22078:forced:1 @0 RacingTest": racing("defense", "STRAIGHT", "its stage was defeated."),
  "22079:forced:1 @0 RacingTest": racing("willpower", "STRAIGHT", "its stage was defeated."),
  "22080:forced:1 @0 RacingTest": racing("attack", "TURN", "its stage was defeated."),

  // 22077:B:2 (a failed test): each player discards an ally he controls.
  "22077:forced:1 @1.0 Pick": { owned: true, why: "the racing test failed.", note: "Choose 1 ally you control to discard.", verb: "Discard" },
};
