// The alep-standalone family's pieces (src/catalog/families/alep-standalone.ts, the standalone scenarios of A Long-extended Party): templates for its verbs, the words of its stat flags, its condition and the samples read-fields.test.ts checks them with.
import { amt, pck, type ConditionTemplates, type Samples, type Templates } from "../family-kit.ts";
import { str } from "../kit.ts";

export const ALEP_STANDALONE_TEMPLATES: Templates = {
  BuildSecondDeck: (i) => ({ text: `Setup: every set-aside card with the trait ${str(i.trait)} is put facedown into the ${str(i.deck)} deck, a second encounter deck, and the deck is shuffled by the game seed (no card of it is ever discarded: it goes to the bottom of this deck)`, read: ["deck", "trait"] }),
  RevealFromDeck: (i) => ({ text: `the first player reveals the top card of the ${str(i.deck)} deck as an encounter card; its When Revealed effects resolve; then the card goes to the bottom of that deck (nothing with an empty deck)`, read: ["deck"] }),
  AttachToEngagedEnemy: (i) => ({ text: `the first player chooses a ${str(i.trait)} enemy engaged with a player; this card attaches to it and that player controls this card (with none, this card is removed from the game)`, read: ["trait"] }),
  AddRandomSideQuestToStaging: (i) => ({ text: `one random set-aside encounter side quest without the trait ${str(i.exceptTrait)} (drawn by the game seed) is added to the staging area, faceup and not revealed (nothing when none is set aside)`, read: ["exceptTrait"] }),
  RemoveEnemiesWithTrait: (i) => ({ text: `every enemy card with the trait ${str(i.trait)} leaves the game wherever it lies (in play, in the deck, in the discard pile or in the victory display)`, read: ["trait"] }),
  FlipToBackWhenDefeated: () => ({ text: "marker: when this side quest is defeated it is not added to the victory display; it shows side B in the staging area and the When Revealed effects of side B resolve in the first player's name", read: [] }),
  FlipToBack: () => ({ text: "this card flips over: it shows side B in the staging area (no progress, no longer the current quest) and the When Revealed effects of side B resolve in the first player's name", read: [] }),
  PickRandom: (i, ctx) => ({ text: `the game seed picks one ${pck(i.pick, ctx)} for the acting player; it becomes the picked card (nothing is picked with none)`, read: ["pick"] }),
  DiscardMostAttachments: () => ({ text: "the acting player's hero with the most attachments (the player chooses among heroes tied; none with no attachment) is discarded all its attachments", read: [] }),
  DiscardAllHeroResources: () => ({ text: "every hero the acting player controls loses all its resource tokens (discarded, not spent)", read: [] }),
  ImprisonAlly: () => ({ text: "the acting player's ally with the highest printed cost (they choose among a tie) loses its attachments and tokens and is captured facedown under this card; it returns into play, ready and under its owner, when this card leaves play", read: [] }),
  ReturnsCapturedAllies: () => ({ text: "marker: the ally captured under this card comes back into play, faceup and ready, under its owner when this card leaves play (families/captured/rescue.ts)", read: [] }),
};

export const ALEP_STANDALONE_SAMPLES: Samples = {
  BuildSecondDeck: [{ verb: "BuildSecondDeck", deck: "sharkey", trait: "Sharkey" }],
  RevealFromDeck: [{ verb: "RevealFromDeck", deck: "sharkey" }],
  AttachToEngagedEnemy: [{ verb: "AttachToEngagedEnemy", trait: "Shirriff" }],
  AddRandomSideQuestToStaging: [{ verb: "AddRandomSideQuestToStaging", exceptTrait: "Doom" }],
  RemoveEnemiesWithTrait: [{ verb: "RemoveEnemiesWithTrait", trait: "Shirriff" }],
  FlipToBackWhenDefeated: [{ verb: "FlipToBackWhenDefeated" }],
  FlipToBack: [{ verb: "FlipToBack" }],
  PickRandom: [{ verb: "PickRandom", pick: { type: "ally", control: "you" } }],
  DiscardMostAttachments: [{ verb: "DiscardMostAttachments" }],
  DiscardAllHeroResources: [{ verb: "DiscardAllHeroResources" }],
  ImprisonAlly: [{ verb: "ImprisonAlly" }],
  ReturnsCapturedAllies: [{ verb: "ReturnsCapturedAllies" }],
};

export const ALEP_STANDALONE_CONDITIONS: ConditionTemplates = {
  threatAboveEngagement: (c) => ({ text: `the threat of the player ${c.of === "attacker" ? "the attacking enemy is engaged with (the defending player)" : "this enemy is engaged with"} is higher than ${c.of === "attacker" ? "the attacking" : "this"} enemy's engagement cost`, read: ["of"] }),
};

export const ALEP_STANDALONE_CONDITION_SAMPLES: Samples = {
  threatAboveEngagement: [{ kind: "threatAboveEngagement", of: "self" }, { kind: "threatAboveEngagement", of: "attacker" }],
};

// The plain words a stat flag of the family adds after its name.
export const ALEP_STANDALONE_STAT_NOTES: Readonly<Record<string, string>> = {
  sharkeyUncancelable: " (no cancel Response is offered against the When Revealed effects of a card with the trait Sharkey; the whole reveal can still be canceled)",
  stageCappedByTokens: " (this quest stage cannot hold more progress than the resource tokens on the cards in play that hold tokenCapsStage; with no such card in play it has no cap)",
  tokenCapsStage: " (the resource tokens on this card cap the progress of a quest stage that holds stageCappedByTokens)",
  spreadsCombatDamage: " (the damage of this enemy's attack is not dealt to the defender: the defending player distributes it among their characters)",
  returnsWhenReleased: " (when this captured card is rescued it returns into play under its owner, faceup and ready, and not into the owner's hand)",
};
