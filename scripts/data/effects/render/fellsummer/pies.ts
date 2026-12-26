// The words for what pies adds (src/catalog/families/fellsummer/pies.ts and names/pies.ts). `TEMPLATES` and `SAMPLES` are by verb; `CONDITIONS`, `AMOUNTS` and `PICKS` by the name a `fell` condition, amount or pick holds. fellsummer/index.ts gathers them.
import type { FellWords } from "./kit.ts";

const LOSERS: Readonly<Record<string, string>> = {
  actor: "the acting player",
  each: "every player, the first player first,",
  firstPlayer: "the first player",
  engaged: "the player this enemy is engaged with (nobody while it is not engaged)",
};

/** What a flag of the scenario means. */
const PIES_STAT_NOTES: Readonly<Record<string, string>> = {
  piesFoodShield: " (held by a hero: the next time a resource token would be discarded from its controller's Food objective, the hero takes 1 damage instead and Protector of the Pies is discarded)",
  piesFoodLossLoses: " (held by the table: the players lose the game at once when a resource token is discarded from any Food objective)",
  piesFoodPaid: " (1 token has replaced this attack's damage)",
  piesFoodForDamage: " (when its attack would damage a character of the engaged player, 1 token is discarded from that player's Food objective instead)",
  piesNoRoadTravel: " (held by the table: the Travel effects of Road locations are ignored)",
  attackedByDefense: " (a character attacking it uses its current Defense instead of its Attack, attack bonuses not added)",
  attackedByHitPoints: " (a character attacking it uses its printed hit points instead of its Attack, attack bonuses not added and damage not taken off)",
};

export const WORDS: FellWords = {
  templates: {
    PiesTakeFood: (i) => ({ text: `the acting player puts a random set-aside Food objective into play under their control with ${String(i.tokens)} resource tokens on it`, read: ["tokens"] }),
    PiesLoseFood: (i) => ({ text: `${LOSERS[String(i.who)] ?? String(i.who)} discards 1 resource token from their Food objective (Protector of the Pies may take it on its hero; the Food objective's Forced effect hears it; in stage 2B it loses the game)`, read: ["who"] }),
    PiesRefillFood: (i) => ({ text: `the player with the fewest tokens on their Food objective places 1 token on it and reveals an encounter card, resolved in full; again until each player has ${String(i.to)} tokens (the first player chooses among tied players)`, read: ["to"] }),
    PiesExchangeFood: () => ({ text: "the first player may choose two players who exchange their Food objectives, tokens staying on each card (with one player: they may exchange theirs for a random set-aside Food objective, moving all tokens)", read: [] }),
    PiesRemoveDeckTop: (i) => ({ text: `the top ${String(i.amount)} cards of the acting player's deck are removed from the game`, read: ["amount"] }),
    PiesAttackForFood: () => ({ text: "this enemy makes an immediate attack against the first player; if the attack deals damage, 1 resource token is discarded from that player's Food objective and this enemy is discarded", read: [] }),
  },
  samples: {
    PiesTakeFood: [{ verb: "PiesTakeFood", tokens: 5 }],
    PiesLoseFood: [{ verb: "PiesLoseFood", who: "actor" }, { verb: "PiesLoseFood", who: "each" }, { verb: "PiesLoseFood", who: "firstPlayer" }, { verb: "PiesLoseFood", who: "engaged" }],
    PiesRefillFood: [{ verb: "PiesRefillFood", to: 5 }],
    PiesExchangeFood: [{ verb: "PiesExchangeFood" }],
    PiesRemoveDeckTop: [{ verb: "PiesRemoveDeckTop", amount: 8 }],
    PiesAttackForFood: [{ verb: "PiesAttackForFood" }],
  },
  conditions: {},
  conditionSamples: [],
  amounts: { piesFoodTokens: "the number of resource tokens on the acting player's Food objective" },
  statNotes: PIES_STAT_NOTES,
  picks: { piesMostRestricted: "with the most restricted attachments among all heroes (a tie, none anywhere included, offers each)" },
  pickSamples: [{ type: "hero", control: "any", fell: "piesMostRestricted" }],
};
