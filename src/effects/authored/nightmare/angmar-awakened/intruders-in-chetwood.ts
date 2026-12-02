import type { Condition, Effect, PickSpec } from "../../../../catalog/boundary.ts";

// Intruders in Chetwood Nightmare (deck 9037, data/printed/nightmare.json). The setup card's lines are the reminder and the recipe the build applies (inert). The new cards search the encounter deck, its discard pile and the victory display for a card of the scenario and reveal it (SearchReveal `victory`: a card found there is not
// "revealed from the encounter deck", so Iârion's Response of 09016:A:3 does not hear it) or add it to the staging area (SearchMove `victory`). Time, the side quests in the staging area and Iârion are the scenario's vocabulary (../angmar-awakened/intruders-in-chetwood.ts). The readings are in
// docs/scenarios/angmar-awakened/intruders-in-chetwood.md (Nightmare).
// Rules: mec108.side-quests, mec108.side-quests-in-play, rr.search, rr.reveal, rr.effects, rr.first-player, rr.then, rr.travel, rr.step-6-4-2, faq.victory-display, faq.reveal-and-add, faq.enemy-attacks-outside-combat (data/rules/entries.json).
const IARION_RESCUE = "09024";
const ORC_AMBUSH = "09046";
const ORC_REARGUARD = "09023";
const ORC_WAR_PARTY = "09017";
const LOST_IN_THE_WILDERNESS = "09051";
const SHADOW_THE_WAR_PARTY = "903709";
const PROTECT_THE_BREELANDERS = "903710";

const IN_STAGING: Condition = { kind: "sourceIn", zone: "staging" };
const PHASE_QUEST: Condition = { kind: "phase", is: "Quest" };
// "If no progress was placed on it this round."
const NO_PROGRESS_HERE: Condition = { kind: "flag", stat: "progressPlacedHere", holder: "self", is: false };
const MY_CHARACTER: PickSpec = { type: "character", control: "you" };
const ANY_CHARACTER: PickSpec = { type: "character", control: "any" };
// "Orc War Party" in play: engaged with a player, and in the staging area.
const ORC_WAR_PARTY_ENGAGED: PickSpec = { type: "enemy", control: "any", names: ["Orc War Party"] };
const ORC_WAR_PARTY_STAGED: PickSpec = { type: "enemy", control: "any", stagingOnly: true, names: ["Orc War Party"] };
const ORC_WAR_PARTY_IN_PLAY: PickSpec = { type: "enemy", control: "any", staging: true, names: ["Orc War Party"] };
// "After X attacks and destroys an ally": this attack destroyed its defender (a discard or a return to hand of the ally is not a destruction), and the defender is an ally.
const DEFENDER_DESTROYED_ALLY: Condition = { kind: "all", conditions: [{ kind: "attackDestroyed" }, { kind: "matches", card: "other", pick: { type: "ally", control: "any" }, inPlay: false }] };
// "Search the encounter deck, discard pile and victory display for X and reveal it": the first player reveals it. None found, or the card already in play: nothing.
const FIND_AND_REVEAL = (code: string) => ({ verb: "SearchReveal", code, victory: true, who: "firstPlayer" }) as const;

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 903702 Orc Abductor. A:1: at the end of the round, in the staging area, Rescue Iârion is found and revealed (a side quest: Time 4 and the rest resolve); the deck is shuffled. A:2 (Shadow): 1 damage to the defending character (an undefended attack has none: nothing).
  { id: "903702:forced:1", cardCode: "903702", lines: ["903702:A:1"], timing: "forced", trigger: "endOfRound", condition: IN_STAGING, instructions: [FIND_AND_REVEAL(IARION_RESCUE), { verb: "ShuffleEncounterDeck" }] },
  { id: "903702:shadow:1", cardCode: "903702", lines: ["903702:A:2"], timing: "shadow", instructions: [{ verb: "DamageCard", amount: 1, target: "defender" }] },

  // 903703 Soldier of Angmar (Shadow +2 Attack is a template). A:1: after it attacks and destroys an ally, Orc Ambush is found and revealed (its When Revealed engages an Orc with each player); the deck is shuffled.
  { id: "903703:forced:1", cardCode: "903703", lines: ["903703:A:1"], timing: "forced", trigger: "attackResolved", subject: "self", condition: DEFENDER_DESTROYED_ALLY, instructions: [FIND_AND_REVEAL(ORC_AMBUSH), { verb: "ShuffleEncounterDeck" }] },

  // 903704 Northern Chetwood. A:1: after progress is placed on it (each placement once, while it is still in play) Lost in the Wilderness is found and revealed. A:2 (Shadow): after the attack the defending player discards a random card from his hand for each point of damage dealt.
  { id: "903704:forced:1", cardCode: "903704", lines: ["903704:A:1"], timing: "forced", trigger: "progressPlaced", subject: "self", instructions: [FIND_AND_REVEAL(LOST_IN_THE_WILDERNESS)] },
  { id: "903704:shadow:1", cardCode: "903704", lines: ["903704:A:2"], timing: "shadow", instructions: [{ verb: "AfterAttack", instructions: [{ verb: "DiscardRandomFromHand", amount: { dealt: true } }] }] },

  // 903705 Greenway Path (Shadow is a template). A:1: at the end of the round, in the staging area, Shadow the War Party is found and revealed.
  { id: "903705:forced:1", cardCode: "903705", lines: ["903705:A:1"], timing: "forced", trigger: "endOfRound", condition: IN_STAGING, instructions: [FIND_AND_REVEAL(SHADOW_THE_WAR_PARTY)] },

  // 903706 Outskirts of Archet (Shadow is a template). A:1 (Travel): Protect the Bree-landers is found and revealed; the search is payable when it finds nothing (rr.travel), so the players can always travel here.
  { id: "903706:travel:1", cardCode: "903706", lines: ["903706:A:1"], timing: "travel", instructions: [FIND_AND_REVEAL(PROTECT_THE_BREELANDERS)] },

  // 903707 A Great Host. Each player returns each enemy engaged with him to the staging area; then the first player decides for the table: Orc Rearguard is found and revealed, or each player deals 4 damage to a character he controls (rr.effects: an option is offered when it can change the game); the deck is shuffled.
  {
    id: "903707:whenRevealed:1",
    cardCode: "903707",
    lines: ["903707:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "ReturnToStaging", target: { kind: "engagedEnemies", who: "each", pick: "all" } },
      {
        verb: "Choose",
        who: "firstPlayer",
        options: [
          { id: "search", requires: { kind: "searchable", code: ORC_REARGUARD, victory: true }, instructions: [FIND_AND_REVEAL(ORC_REARGUARD)] },
          {
            id: "damage",
            requires: { kind: "canPick", pick: ANY_CHARACTER },
            instructions: [{ verb: "AssignDamage", amount: 4, pick: MY_CHARACTER, who: "eachSeat", single: true }],
          },
        ],
      },
      { verb: "ShuffleEncounterDeck" },
    ],
  },

  // 903708 Kill Them! An Orc War Party is found and added to the staging area (not revealed); the deck is shuffled; then the first player decides: all progress comes off the main quest card (offered with progress on it), or each Orc War Party in the staging area makes an immediate attack against the player with the highest
  // threat (the first player chooses among a tie; a shadow card is dealt to each attack).
  {
    id: "903708:whenRevealed:1",
    cardCode: "903708",
    lines: ["903708:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "SearchMove", code: ORC_WAR_PARTY, to: "staging", victory: true },
      { verb: "ShuffleEncounterDeck" },
      {
        verb: "Choose",
        who: "firstPlayer",
        options: [
          { id: "remove", requires: { kind: "stageProgress", min: 1 }, instructions: [{ verb: "RemoveAllQuestProgress", of: "stage" }] },
          { id: "attack", requires: { kind: "canPick", pick: ORC_WAR_PARTY_STAGED }, instructions: [{ verb: "PickHighestThreat" }, { verb: "SwitchActor", to: "picked" }, { verb: "Each", pick: ORC_WAR_PARTY_STAGED, instructions: [{ verb: "AttackFromStaging" }] }] },
        ],
      },
    ],
  },

  // 903709 Shadow the War Party (side quest). A:1: while it is in play each Orc War Party in play cannot be engaged, cannot be dealt damage and gets +2 Threat. A:2: When Revealed (also when found by a search): each engaged Orc War Party returns to the staging area.
  {
    id: "903709:constant:1",
    cardCode: "903709",
    lines: ["903709:A:1"],
    timing: "constant",
    instructions: [
      { verb: "ModifyStat", stat: "cannotBeEngaged", amount: 1, until: "whileSourceInPlay", holders: ORC_WAR_PARTY_IN_PLAY },
      { verb: "ModifyStat", stat: "cannotTakeDamage", amount: 1, until: "whileSourceInPlay", holders: ORC_WAR_PARTY_IN_PLAY },
      { verb: "ModifyStat", stat: "threat", amount: 2, until: "whileSourceInPlay", holders: ORC_WAR_PARTY_IN_PLAY },
    ],
  },
  { id: "903709:whenRevealed:1", cardCode: "903709", lines: ["903709:A:2"], timing: "whenRevealed", instructions: [{ verb: "Each", pick: ORC_WAR_PARTY_ENGAGED, instructions: [{ verb: "ReturnToStaging", target: { kind: "picked" } }] }] },

  // 903710 Protect the Bree-landers (side quest, 10 quest points; Surge is a keyword). A:2: at the end of the quest phase, if no progress was placed on it this round (the quest phase that revealed it included), 1 resource goes on it; then each player raises his threat by the resources on it, in a round when the resource was placed only (rr.then: the part after "Then"
  // does not resolve when the part before it did not).
  {
    id: "903710:forced:1",
    cardCode: "903710",
    lines: ["903710:A:2"],
    timing: "forced",
    trigger: "endOfPhase",
    condition: PHASE_QUEST,
    instructions: [
      { verb: "PlaceResourceTokens", amount: 1, on: "self", when: NO_PROGRESS_HERE },
      { verb: "RaiseThreat", amount: { stat: "resources", of: "self" }, who: "eachSeat", when: NO_PROGRESS_HERE },
    ],
  },
];

export const AUTHORED_REPLACES: readonly string[] = [];
