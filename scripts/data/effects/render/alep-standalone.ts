// The alep-standalone family's pieces (src/catalog/families/alep-standalone.ts, the standalone scenarios of A Long-extended Party): templates for its verbs, the words of its stat flags, its condition and the samples read-fields.test.ts checks them with.
import { type ConditionTemplates, type Samples, type Templates } from "./family-kit.ts";
import { ALEP_REGION_CONDITIONS, ALEP_REGION_CONDITION_SAMPLES, ALEP_REGION_SAMPLES, ALEP_REGION_STAT_NOTES, ALEP_REGION_TEMPLATES } from "./alep-regions.ts";
import { ALEP_SIEGE_CONDITIONS, ALEP_SIEGE_CONDITION_SAMPLES, ALEP_SIEGE_SAMPLES, ALEP_SIEGE_TEMPLATES } from "./alep-siege.ts";
import { ALEP_HOBBIT_CONDITIONS, ALEP_HOBBIT_CONDITION_SAMPLES, ALEP_HOBBIT_SAMPLES, ALEP_HOBBIT_TEMPLATES } from "./alep-hobbit.ts";
import { str } from "./kit.ts";

export const ALEP_STANDALONE_TEMPLATES: Templates = {
  BuildSecondDeck: (i) => ({ text: `Setup: every set-aside card with the trait ${str(i.trait)} is put facedown into the ${str(i.deck)} deck, a second encounter deck, and the deck is shuffled by the game seed (no card of it is ever discarded: it goes to the bottom of this deck)`, read: ["deck", "trait"] }),
  RevealFromDeck: (i) => ({ text: `the first player reveals the top card of the ${str(i.deck)} deck as an encounter card; its When Revealed effects resolve; then the card goes to the bottom of that deck (nothing with an empty deck)`, read: ["deck"] }),
  AttachToEngagedEnemy: (i) => ({ text: `the first player chooses a ${str(i.trait)} enemy engaged with a player; this card attaches to it and that player controls this card; through its turncoat that player then controls the enemy as an ally, and the enemy leaves its engagement (with none, this card is removed from the game)`, read: ["trait"] }),
  AddRandomSideQuestToStaging: (i) => ({ text: `one random set-aside encounter side quest without the trait ${str(i.exceptTrait)} (drawn by the game seed) is added to the staging area, faceup and not revealed (nothing when none is set aside)`, read: ["exceptTrait"] }),
  RemoveEnemiesWithTrait: (i) => ({ text: `every enemy card with the trait ${str(i.trait)} leaves the game wherever it lies (in play, in the deck, in the discard pile or in the victory display)`, read: ["trait"] }),
  FlipToBackWhenDefeated: () => ({ text: "marker: when this side quest is defeated it is not added to the victory display; it shows side B in the staging area and the When Revealed effects of side B resolve in the first player's name", read: [] }),
  FlipToBack: (i, ctx) => ({ text: `${typeof i.target === "string" ? `${ctx.nameOf?.(i.target) ?? i.target} (${i.target}) flips over` : "this card flips over"}: it shows side B in the staging area (no progress, no longer the current quest) and the When Revealed effects of side B resolve in the first player's name`, read: ["target"] }),
  DiscardMostAttachments: () => ({ text: "the acting player's hero with the most attachments (the player chooses among heroes tied; none with no attachment) is discarded all its attachments", read: [] }),
  DiscardAllHeroResources: () => ({ text: "every hero the acting player controls loses all its resource tokens (discarded, not spent)", read: [] }),
  ImprisonAlly: () => ({ text: "the acting player's ally with the highest printed cost (they choose among a tie) loses its attachments and tokens and is captured facedown under this card; it stays there until ReturnCapturedAlly", read: [] }),
  ReturnCapturedAlly: () => ({ text: "each card captured facedown under this card comes back into play, faceup and ready, under its owner (this card is no longer in play: it was explored)", read: [] }),
  ...ALEP_REGION_TEMPLATES,
  ...ALEP_SIEGE_TEMPLATES,
  ...ALEP_HOBBIT_TEMPLATES,
};

export const ALEP_STANDALONE_SAMPLES: Samples = {
  BuildSecondDeck: [{ verb: "BuildSecondDeck", deck: "sharkey", trait: "Sharkey" }],
  RevealFromDeck: [{ verb: "RevealFromDeck", deck: "sharkey" }],
  AttachToEngagedEnemy: [{ verb: "AttachToEngagedEnemy", trait: "Shirriff" }],
  AddRandomSideQuestToStaging: [{ verb: "AddRandomSideQuestToStaging", exceptTrait: "Doom" }],
  RemoveEnemiesWithTrait: [{ verb: "RemoveEnemiesWithTrait", trait: "Shirriff" }],
  FlipToBackWhenDefeated: [{ verb: "FlipToBackWhenDefeated" }],
  FlipToBack: [{ verb: "FlipToBack" }, { verb: "FlipToBack", target: "501014" }],
  DiscardMostAttachments: [{ verb: "DiscardMostAttachments" }],
  DiscardAllHeroResources: [{ verb: "DiscardAllHeroResources" }],
  ImprisonAlly: [{ verb: "ImprisonAlly" }],
  ReturnCapturedAlly: [{ verb: "ReturnCapturedAlly" }],
  ...ALEP_REGION_SAMPLES,
  ...ALEP_SIEGE_SAMPLES,
  ...ALEP_HOBBIT_SAMPLES,
};

export const ALEP_STANDALONE_CONDITIONS: ConditionTemplates = {
  threatAboveEngagement: (c) => ({ text: `the threat of the player ${c.of === "attacker" ? "the attacking enemy is engaged with (the defending player)" : "this enemy is engaged with"} is higher than ${c.of === "attacker" ? "the attacking" : "this"} enemy's engagement cost`, read: ["of"] }),
  ...ALEP_REGION_CONDITIONS,
  ...ALEP_SIEGE_CONDITIONS,
  ...ALEP_HOBBIT_CONDITIONS,
};

export const ALEP_STANDALONE_CONDITION_SAMPLES: Samples = {
  threatAboveEngagement: [{ kind: "threatAboveEngagement", of: "self" }, { kind: "threatAboveEngagement", of: "attacker" }],
  ...ALEP_REGION_CONDITION_SAMPLES,
  ...ALEP_SIEGE_CONDITION_SAMPLES,
  ...ALEP_HOBBIT_CONDITION_SAMPLES,
};

// The plain words a stat flag of the family adds after its name.
export const ALEP_STANDALONE_STAT_NOTES: Readonly<Record<string, string>> = {
  sharkeyUncancelable: " (no cancel Response is offered against the When Revealed effects of a card with the trait Sharkey; nor the whole reveal)",
  stageCappedByTokens: " (this quest stage cannot hold more progress than the resource tokens on the cards in play that hold tokenCapsStage; with no such card in play it has no cap)",
  tokenCapsStage: " (the resource tokens on this card cap the progress of a quest stage that holds stageCappedByTokens)",
  noteQuestingProgress: " (the table notes the progress placed on the main quest stage by questing successfully, to the end of the round: the condition questProgressNoted reads it)",
  cannotFight: " (no character this seat controls, now or entering play later, is declared as an attacker or a defender)",
  removesHostWhenLeaves: " (when this card is discarded from the enemy it lies on, that enemy is removed from the game too)",
  ...ALEP_REGION_STAT_NOTES,
  spreadsCombatDamage: " (the damage of this enemy's attack is not dealt to the defender: the defending player distributes it among their characters)",
};
