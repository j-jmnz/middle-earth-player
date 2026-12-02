import type { Condition, Effect, PickSpec } from "../../../../catalog/boundary.ts";

// We Must Away, Ere Break of Day Nightmare (deck 9055, data/printed/nightmare.json). The setup card's A:1 (reminder) and its side B (the recipe and the Play Tip) are inert, except A:2: the Troll Key and the Troll Purse gain surge as they are revealed. The new cards use the vocabulary of
// ../../the-hobbit/we-must-away-ere-break-of-day.ts: the Sack deck (`Sack`, `sacked`), Troll enemies, the refresh phase and the encounter discard pile. Night Wanes Slow ends the discards of stage 2B (`StopQuestProgress`, families/nightmare/hobbit.ts) and One By One
// puts the Sack of the destroyed character on top of the Sack deck (`ReturnSackToTop`). The readings are in docs/scenarios/the-hobbit/we-must-away-ere-break-of-day.md (We Must Away, Ere Break of Day Nightmare).
// Rules: rr.surge, rr.forced, rr.destroy, rr.cannot, rr.travel, rr.then, rr.the-word-choose, rr.printed, rr.effects, faq.reveal-and-add, faq.enemy-attacks-outside-combat, hob.sack-deck, hob.sack-x (data/rules/entries.json).
const KEY_AND_PURSE: PickSpec = { type: "objective", control: "any", names: ["Troll Key", "Troll Purse"] };
const AN_UNEXPECTED_PARTY = "131023";
const SACK_CARRIER: PickSpec = { type: "character", control: "any", hasAttachment: { trait: "Sack" } };
const ALLY_WITHOUT_SACK: PickSpec = { type: "ally", control: "you", hasAttachment: { trait: "Sack", none: true } };
const ATTACKER_IS_TROLL: Condition = { kind: "matches", card: "attacker", pick: { type: "enemy", control: "any", trait: "Troll", staging: true } };
const ACTIVE_IS_SELF: Condition = { kind: "sourceIn", zone: "activeLocation" };

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 905501 We Must Away, Ere Break of Day Nightmare (setup card). A:2: each time a Troll Key or a Troll Purse is revealed it gains surge (a copy added to the staging area is not revealed, faq.reveal-and-add).
  { id: "905501:forced:1", cardCode: "905501", lines: ["905501:A:2"], timing: "forced", trigger: "revealed", subject: KEY_AND_PURSE, instructions: [{ verb: "GrantSurgeToSubject" }] },

  // 905502 A Murder of Crows. A:1: a random card of the encounter discard pile is revealed (faq.reveal-and-add: "reveal and add" means "reveal"), with no card there nothing happens. A:2: a replacement (rr.destroy, "would be destroyed ... instead"): the Crows are never destroyed, they shuffle back into the encounter deck (`shufflesInsteadOfDestroyed`, families/nightmare/shuffle-back.ts) and no "after an enemy is destroyed" effect hears it.
  { id: "905502:whenRevealed:1", cardCode: "905502", lines: ["905502:A:1"], timing: "whenRevealed", instructions: [{ verb: "PickRandom", pick: { type: "card", control: "any", from: "encounterDiscard" } }, { verb: "ResolveWhenRevealed", card: "picked", reveal: true, when: { kind: "canPick", pick: { type: "card", control: "any", from: "encounterDiscard" } } }] },
  { id: "905502:constant:1", cardCode: "905502", lines: ["905502:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "shufflesInsteadOfDestroyed", amount: 1, until: "whileSourceInPlay", target: "self" }] },

  // 905503 Red River-bank. A:1: at the beginning of the refresh phase the top card of the encounter discard pile goes to the bottom of the encounter deck and each player's threat rises by that card's printed Threat (0 for a card with none).
  {
    id: "905503:forced:1",
    cardCode: "905503",
    lines: ["905503:A:1"],
    timing: "forced",
    trigger: "beginningOfPhase",
    condition: { kind: "phase", is: "Refresh" },
    instructions: [{ verb: "MoveEncounterCard", card: "discardTop", to: "deckBottom" }, { verb: "RaiseThreat", amount: { stat: "threat", of: "picked", printed: true }, who: "eachSeat" }],
  },

  // 905504 Wicked Hilltops. A:1: after progress is placed on it (the placement that explores it too) each player, the first player first, chooses and discards an ally he controls that has no Sack card attached. A:2 (Shadow) is a template line.
  {
    id: "905504:forced:1",
    cardCode: "905504",
    lines: ["905504:A:1"],
    timing: "forced",
    trigger: "progressPlacedOnSelf",
    subject: "self",
    instructions: [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "Pick", pick: ALLY_WITHOUT_SACK, when: { kind: "canPick", pick: ALLY_WITHOUT_SACK } }, { verb: "DiscardPicked", when: { kind: "canPick", pick: ALLY_WITHOUT_SACK } }] }],
  },

  // 905505 Comfortable Light. A:1: no progress can be placed on it, so the quest takes the progress as the active location (it has no quest points). A:2: Sack 1 as the players travel here. A:3: after it becomes the active location it is discarded.
  { id: "905505:constant:1", cardCode: "905505", lines: ["905505:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "noProgressPlaced", amount: 1, until: "whileSourceInPlay", target: "self" }] },
  { id: "905505:travel:1", cardCode: "905505", lines: ["905505:A:2"], timing: "travel", instructions: [{ verb: "Sack", amount: 1 }] },
  { id: "905505:forced:1", cardCode: "905505", lines: ["905505:A:3"], timing: "forced", trigger: "becameActive", subject: "self", condition: ACTIVE_IS_SELF, instructions: [{ verb: "Discard", target: { kind: "self" } }] },

  // 905506 Mince Them Fine. A:1: each engaged Troll enemy makes an immediate attack; if the players are at stage 1 they advance to stage 2A at once (a separate sentence: it does not need an attack). A:2 (Shadow): a Troll attacker returns to the staging area after the attack.
  {
    id: "905506:whenRevealed:1",
    cardCode: "905506",
    lines: ["905506:A:1"],
    timing: "whenRevealed",
    instructions: [{ verb: "ImmediateAttackEach", trait: "Troll", notStaging: true }, { verb: "AdvanceStage", when: { kind: "stageIsCurrent", code: AN_UNEXPECTED_PARTY } }],
  },
  { id: "905506:shadow:1", cardCode: "905506", lines: ["905506:A:2"], timing: "shadow", instructions: [{ verb: "AfterAttack", when: ATTACKER_IS_TROLL, instructions: [{ verb: "ReturnToStaging", target: { kind: "self" } }] }] },

  // 905507 Night Wanes Slow. A:1: when it is discarded from the top of the encounter deck by stage 2B's progress discards (`questDiscarded`, fired by that discard only; printed Play Tip: one card at a time) the remaining discards of that progress are not made and no more progress can be placed this phase.
  // A:2: the encounter discard pile is shuffled into the encounter deck (this card is still being resolved, so it is not in it), then 1 additional encounter card is revealed at once.
  {
    id: "905507:forced:1",
    cardCode: "905507",
    lines: ["905507:A:1"],
    timing: "forced",
    trigger: "questDiscarded",
    subject: "self",
    instructions: [{ verb: "StopQuestProgress" }],
  },
  { id: "905507:whenRevealed:1", cardCode: "905507", lines: ["905507:A:2"], timing: "whenRevealed", instructions: [{ verb: "ShuffleEncounterDiscard", exceptSource: true }, { verb: "RevealEncounter" }] },

  // 905508 One By One. A:1: the first player chooses a character with a Sack card attached and destroys it; then that Sack goes on top of the Sack deck and Sack 1 draws it (no target: nothing is destroyed and the Then part is not attempted, rr.then; `ReturnSackToTop` sets X to 1 when it moved a Sack).
  {
    id: "905508:whenRevealed:1",
    cardCode: "905508",
    lines: ["905508:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "Pick", pick: { ...SACK_CARRIER, who: "firstPlayer" }, when: { kind: "canPick", pick: SACK_CARRIER } },
      { verb: "ReturnSackToTop", when: { kind: "canPick", pick: SACK_CARRIER } },
      { verb: "Destroy", target: { kind: "picked" }, when: { kind: "x", min: 1 } },
      { verb: "Sack", amount: 1, when: { kind: "x", min: 1 } },
    ],
  },
];

export const AUTHORED_REPLACES: readonly string[] = [];
