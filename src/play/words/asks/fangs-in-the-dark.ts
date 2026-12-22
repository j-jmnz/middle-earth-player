import type { Ask } from "../asks.ts";
import { DESTROYED_BY, type When } from "../asks-conditions.ts";

// The choice words of Fangs in the Dark (fell-summer part 5), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario fangs-in-the-dark --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=fangs-in-the-dark` prints each sentence.
// A choice of one player's own is owned: two-handed the sentence leads with that player, or with the player and "for the Bree-landers", whose choices the first player makes. `{theirs}` is then "their".
// The questions that FangsRevealBree, FangsPickSeat and FangsSearchHighestAttack ask have their words in ../fell-summer/fangs.ts.

// Losing Wolfsbane Jack loses the game (309052:A:3), so a row that can destroy him says so.
const JACK: When = { kind: "matches", card: "picked", pick: { type: "hero", control: "any", names: ["Wolfsbane Jack"] } };

/** The warning of a row that deals `damage`. */
const damageCaution = (damage: number): NonNullable<Ask["caution"]> => ({
  when: DESTROYED_BY(damage),
  text: [{ when: JACK, text: "Tap again: Wolfsbane Jack is destroyed and the game is lost" }, { text: "Tap again: {picked} is destroyed" }],
});

const EXHAUST: Ask = { owned: true, note: "{card}: choose 1 of {theirs} characters to exhaust.", verb: "Exhaust" };
const ATTACKS_BREE: Ask = { note: "{card}: choose the enemy that attacks the Bree-landers.", verb: "Choose", rowStats: ["attack"] };
const TRAIL_EMPTY = { kind: "matches", card: "picked", pick: { type: "objective", control: "any", staging: true, names: ["Follow the Trail"] } } as const;
const TRAIL_COUNTER: Ask = {
  note: "{card}: remove 1 time counter from Follow the Trail.",
  verb: "Remove",
  caution: { when: { kind: "all", conditions: [TRAIL_EMPTY, { kind: "less", left: { stat: "resources", of: "picked" }, right: 2 }] } as When, text: "Tap again: the last time counter is removed and the game is lost" },
};

export const ASKS: Readonly<Record<string, Ask>> = {
  "309053:response:1 @0 Pick": { note: "{card}: choose a location to place 1 progress on.", verb: "Place" },
  "309054:response:1 @0 Pick": { note: "{card}: choose an enemy to deal 1 damage to.", verb: "Assign" },
  "309054:response:2 @0 Pick": { note: "{card}: choose an enemy to deal 1 damage to.", verb: "Assign" },
  "309056:action:1 @0 Pick": { note: "{card}: choose a character to heal up to 2 damage from.", verb: "Heal" },
  "309061:forced:1 @0 Pick": { owned: true, note: "{card}: choose 1 of {theirs} characters to take 1 damage.", verb: "Assign", caution: damageCaution(1) },
  "309062:forced:1 @0 Pick": EXHAUST,
  "309062:shadow:1 @0 Pick": EXHAUST,
  "309066:whenRevealed:1 @3 SearchMove": { note: "{card}: choose an enemy from the encounter deck or discard pile to put into play engaged with {owner}.", verb: "Engage" },
  "309067:whenRevealed:1 @0.0 Each": { owned: true, note: "{card}: exhaust any of {theirs} characters, one at a time.", verb: "Exhaust", labels: { done: "Done" } },
  "309068:whenRevealed:1 @1 AssignDamage": { note: "{card}: {left} damage left to assign. Choose a character to take 1.", verb: "Assign", caution: damageCaution(1) },
  "309069:whenRevealed:1 @2 Pick": ATTACKS_BREE,
  "309069:whenRevealed:1 @4 SearchMove": { note: "{card}: choose a Stalking Wolf from the encounter deck or discard pile to put into play engaged with {owner}.", verb: "Engage" },
  "309070:forced:1 @0 damage": { label: "Deal 1 damage to the hero with {card}", caution: { when: { kind: "less", left: { stat: "hitPoints", of: "host" }, right: { stat: "damage", of: "host", plus: 2 } } as When, text: "Tap again: {host} is destroyed" } },
  "309070:whenRevealed:1 @1 Pick": { owned: true, note: "{card}: choose 1 of {theirs} heroes to attach it to.", verb: "Attach" },
  "309071:forced:1 @0.0 Pick": { owned: true, note: "{card}: choose 1 of {theirs} ready characters to exhaust and take 1 damage.", verb: "Exhaust", caution: damageCaution(1) },
  "309072:forced:2 @0.0 Pick": { owned: true, note: "{card}: choose 1 of {theirs} allies to discard.", verb: "Discard" },
  "309073:whenRevealed:1 @8 Pick": ATTACKS_BREE,
  "309073:forced:2 @0 Pick": TRAIL_COUNTER,
};
