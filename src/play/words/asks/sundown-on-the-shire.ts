import type { Ask } from "../asks.ts";
import { DESTROYED_BY, ELIMINATED, ELIMINATES_OWNER, type When } from "../asks-conditions.ts";
import { ELIMINATION_LEVEL } from "../../../rules/core/eliminate.ts";

// The choice words of Sundown on the Shire (fell-summer part 2), one entry for each Pick and Choose of its records: `<record id> @<instruction path> <verb | option id>` (src/play/words/asks.ts; docs/design-system-table.md, Choice tray).
// `pnpm test scenario sundown-on-the-shire --words` fails on a Pick or Choose with neither an entry nor words of its own, and `WORDS_DUMP=sundown-on-the-shire` prints each sentence.
// A choice of one player's own (a character, a Chicken or an attachment he controls) is owned: two-handed the sentence leads with the player. The first player's choices (the departure, Sly Fox, Fowl Attention) are not, so the sheet adds who chooses.
// A Chicken that leaves play loses the game on stages 1B and 2B and costs its controller 3 threat on 3B (307099:B:2, 307100:B:1, 307101:B:2), and damage to Duchess goes to her hero (307071:A:1), so the rows that can do either say so.
// The questions that SundownTradeChicken, SundownPutFromHand and SundownTriggerFowl ask have their words and rows in ../fell-summer/sundown.ts.

const DUCHESS: When = { kind: "matches", card: "picked", pick: { type: "objective", control: "any", names: ["Duchess"] } };
const CHICKEN: When = { kind: "matches", card: "picked", pick: { type: "objective", control: "any", trait: "Chicken" } };
const CARRIES_DUCHESS: When = { kind: "matches", card: "picked", pick: { type: "character", control: "any", hasAttachment: { names: ["Duchess"] } } };
// A Chicken leaving play on the first two stages loses the game; on the third it costs threat.
const LOSING_STAGE: When = { kind: "any", conditions: [{ kind: "onStage", stage: 1 }, { kind: "onStage", stage: 2 }] };
const THIRD_STAGE: When = { kind: "onStage", stage: 3 };
const all = (...conditions: When[]): When => ({ kind: "all", conditions }) as When;

/** The card that takes `damage` is destroyed: Duchess passes it to her hero. */
const destroys = (damage: number): When =>
  ({ kind: "any", conditions: [all({ kind: "not", condition: DUCHESS }, DESTROYED_BY(damage)), all(DUCHESS, { kind: "less", left: { stat: "hitPoints", of: "host" }, right: { stat: "damage", of: "host", plus: damage + 1 } } as When)] }) as When;

/** The warning of a row that deals `damage`. */
const damageCaution = (damage: number): NonNullable<Ask["caution"]> => ({
  when: destroys(damage),
  text: [
    { when: all(DUCHESS, LOSING_STAGE), text: "Tap again: her hero is destroyed, Duchess leaves play and the game is lost" },
    { when: DUCHESS, text: "Tap again: the damage destroys her hero" },
    { when: all(CARRIES_DUCHESS, LOSING_STAGE), text: "Tap again: {picked} is destroyed, Duchess leaves play and the game is lost" },
    { when: all(CHICKEN, LOSING_STAGE), text: "Tap again: {picked} is destroyed and the game is lost" },
    { when: all(CHICKEN, THIRD_STAGE), text: "Tap again: {picked} is destroyed. Its controller's threat rises by 3" },
    { text: "Tap again: {picked} is destroyed" },
  ],
});

/** The warning of a row that discards Duchess, an attachment too (307071:A:1; the scenario's doc, Chickens). */
const DUCHESS_DISCARD: NonNullable<Ask["caution"]> = {
  when: DUCHESS,
  text: [
    { when: LOSING_STAGE, text: "Tap again: Duchess leaves play and the game is lost" },
    { when: THIRD_STAGE, text: "Tap again: Duchess is removed and your threat rises by 3" },
    { text: "Tap again: Duchess leaves play" },
  ],
};

// The reveal of a Wolf asks only with the Wolf deck and its discard pile both empty (alep.wolf-deck).
const WOLF_EMPTY: Ask = {
  note: "The Wolf deck and its discard pile are empty. Choose 1 character in play to discard instead of the reveal.",
  verb: "Discard",
  caution: {
    when: { kind: "any", conditions: [CHICKEN, CARRIES_DUCHESS] } as When,
    text: [
      { when: LOSING_STAGE, text: "Tap again: a Chicken leaves play and the game is lost" },
      { when: THIRD_STAGE, text: "Tap again: a Chicken leaves play and threat rises by 3" },
      { text: "Tap again: a Chicken leaves play" },
    ],
  },
};

/** Where ask.ts looks for the reveal made in place of the encounter deck's (307075:A:1, 307102:B:1): no record holds it, its frame is the rule's (alep.wolf-deck), so it asks with the same entry as the records' reveals. */
export const REPLACED_WOLF_REVEAL = { id: "alep.wolf-deck", path: "0", table: { "alep.wolf-deck @0 SundownRevealWolf": WOLF_EMPTY } };

const peck = (damage: number): Ask => ({ owned: true, note: `Peck and Scratch: choose a character you control to take ${damage} damage.`, verb: "Assign", caution: damageCaution(damage) });
const ATTACHMENT: Ask = { owned: true, note: "It Ate What?: choose an attachment you control to discard.", verb: "Discard", caution: DUCHESS_DISCARD };

export const ASKS: Readonly<Record<string, Ask>> = {
  // 307099:A:1 (Setup of Journey to Woodhall): Duchess goes on a hero, then the first player chooses when to leave.
  "307099:setup:1 @1.0 SundownTakeChicken": { owned: true, note: "Your Chicken is Duchess: choose a hero you control to carry her.", verb: "Attach" },
  "307099:setup:1 @2 Choose": { note: "Journey to Woodhall: choose when the players leave." },
  "307099:setup:1 @2 breakfast": { label: "After Breakfast: 1 damage on each hero", detail: "Deal 1 damage to each hero. Each player also exhausts 1 hero they control. Morning stays faceup." },
  "307099:setup:1 @2 secondBreakfast": { label: "After Second Breakfast: start at Midday", detail: "Morning flips to Midday." },
  "307099:setup:1 @2 luncheon": { label: "After Luncheon: Midday with 1 token", detail: "Each player may trade their Chicken and put a card from their hand into play. Morning flips to Midday with 1 resource token." },
  "307099:setup:1 @4.0 Pick": { owned: true, note: "After Breakfast: choose a hero you control to exhaust.", verb: "Exhaust" },

  // The Wolf deck reveals of the stages, the locations and the treacheries: a question only when both Wolf piles are empty.
  "307064:travel:1 @0.0 SundownRevealWolf": WOLF_EMPTY,
  "307066:forced:1 @1.0.wolf.0 SundownRevealWolf": WOLF_EMPTY,
  "307066:forced:2 @1.2 SundownRevealWolf": WOLF_EMPTY,
  "307075:whenRevealed:1 @0 SundownRevealWolf": WOLF_EMPTY,
  "307079:whenRevealed:1 @4 SundownRevealWolf": WOLF_EMPTY,
  "307100:whenRevealed:1 @3.0 SundownRevealWolf": WOLF_EMPTY,
  "307101:whenRevealed:1 @1.0 SundownRevealWolf": WOLF_EMPTY,
  "307102:whenRevealed:1 @1.0 SundownRevealWolf": WOLF_EMPTY,

  // 307066 Sunset: each player in turn raises threat by 3 or takes a Wolf. 307066 Night: 2 damage for each Wolf engaged.
  "307066:forced:1 @1.0 Choose": { owned: true, note: "Sunset: raise your threat by 3, or reveal a card from the Wolf deck and engage it." },
  "307066:forced:1 @1.0 threat": { label: "Raise your threat by 3", caution: ELIMINATES_OWNER(ELIMINATED(3, ELIMINATION_LEVEL)) },
  "307066:forced:1 @1.0 wolf": { label: "Reveal a Wolf and engage it" },
  "307066:forced:2 @1.1.0 Pick": { owned: true, note: "Night: choose a character you control to take 2 damage, for one Wolf engaged with you.", verb: "Assign", caution: damageCaution(2) },

  // The Fowl effects of Mertle (307069) and Edith (307070).
  "307069:triggered:1 @0 Pick": { owned: true, note: "Mertle: choose a character you control to take 1 damage.", verb: "Assign", caution: damageCaution(1) },
  "307070:triggered:1 @1 Pick": { owned: true, note: "Edith: choose another character you control to exhaust.", verb: "Exhaust" },

  // 307076 It Ate What?: the costliest attachment or any 2, and the shadow card.
  "307076:whenRevealed:1 @0.0 Choose": { owned: true, note: "It Ate What?: discard your highest cost attachment, or any 2 attachments you control." },
  "307076:whenRevealed:1 @0.0 costliest": { label: "Discard your highest cost attachment" },
  "307076:whenRevealed:1 @0.0 two": { label: "Discard any 2 of your attachments" },
  "307076:whenRevealed:1 @0.0.costliest.0 Pick": { owned: true, note: "It Ate What?: choose your highest cost attachment to discard.", verb: "Discard", caution: DUCHESS_DISCARD },
  "307076:whenRevealed:1 @0.0.two.0 Pick": ATTACHMENT,
  "307076:whenRevealed:1 @0.0.two.2 Pick": ATTACHMENT,
  "307076:shadow:1 @0 Pick": { owned: true, note: "It Ate What?: choose an attachment on your defending character to discard.", verb: "Discard", caution: DUCHESS_DISCARD },
  "307076:shadow:1 @1 Pick": { owned: true, note: "It Ate What?: choose your highest cost attachment to discard.", verb: "Discard", caution: DUCHESS_DISCARD },

  // 307077 Sly Fox: exhaust or damage a Chicken; in Sunset or Night both.
  "307077:whenRevealed:1 @0 Choose": { note: "Sly Fox: the first player chooses what it costs." },
  "307077:whenRevealed:1 @0 exhaust": { label: "Exhaust a character you control" },
  "307077:whenRevealed:1 @0 damage": { label: "Deal 1 damage to your Chicken" },
  "307077:whenRevealed:1 @0 both": { label: "Both: exhaust and damage, then discard Sly Fox" },
  "307077:whenRevealed:1 @0.exhaust.0 Pick": { note: "Sly Fox: choose a character you control to exhaust.", verb: "Exhaust" },
  "307077:whenRevealed:1 @0.damage.0 Pick": { note: "Sly Fox: choose a Chicken you control to take 1 damage.", verb: "Assign", caution: damageCaution(1) },
  "307077:whenRevealed:1 @0.both.0 Pick": { note: "Sly Fox: choose a character you control to exhaust. Then a Chicken takes 1 damage.", verb: "Exhaust" },
  "307077:whenRevealed:1 @0.both.2 Pick": { note: "Sly Fox: choose a Chicken you control to take 1 damage.", verb: "Assign", caution: damageCaution(1) },
  "307077:shadow:1 @0 Pick": { owned: true, note: "Sly Fox: choose a player's Chicken to take 1 damage.", verb: "Assign", caution: damageCaution(1) },

  // 307078 Peck and Scratch and its shadow card.
  "307078:whenRevealed:1 @0.0 Pick": peck(2),
  "307078:whenRevealed:1 @0.2 Pick": peck(3),
  "307078:shadow:1 @0 Pick": { owned: true, note: "Peck and Scratch: choose your Chicken. {attacker} takes damage equal to the Chicken's Attack.", verb: "Choose", rowStats: ["attack"] },

  // 307079 Fowl Attention: the Wolf returns to staging and attacks the first player with +2 Attack.
  "307079:whenRevealed:1 @0 Pick": { note: "Fowl Attention: choose an engaged Wolf to return to staging. It attacks the first player with +2 Attack.", verb: "Return", rowStats: ["attack"] },
};
