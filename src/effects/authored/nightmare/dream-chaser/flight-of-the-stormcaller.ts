import type { Condition, Effect, PickSpec } from "../../../../catalog/boundary.ts";

// The Flight of the Stormcaller Nightmare (deck 9049, data/printed/nightmare.json). The setup card gives the main quest the Stormcaller's remaining hit points as quest points while the players are at its stage. The cards
// are Raider of the Storm, Tide-runner, Venom's Bite and Sharp Jetties (ships and locations that read the heading and the Stormcaller's area), Cliffside Inlet, Dark and Stormy and Sahír's Getting Away!. The readings are
// in docs/scenarios/dream-chaser.md (Nightmare: Flight of the Stormcaller).
// Rules: dcce.stormcallers-area, dcce.stormcallers-area-stages, dcce.heading, dcce.sailing-tests, dcce.boarding, dcce.ship-objectives, dcce.ship-enemies, rr.damage, rr.cannot, rr.effects, rr.travel, rr.shadow-effects,
// rr.lasting-effects, rr.staging-area, rr.the-word-choose (data/rules/entries.json).
const OFF_COURSE = { kind: "heading", is: "offCourse" } as const;
const ON_COURSE = { kind: "heading", is: "onCourse" } as const;
const WORST = { kind: "heading", is: "worst" } as const;
const SAME_STAGE = { kind: "stormcaller", is: "sameStage" } as const;
// A shift off-course changes the game only while the heading is short of the worst setting (this scenario always has its Heading card).
const CAN_SHIFT: Condition = { kind: "not", condition: WORST };
const SHIP_OBJECTIVE: PickSpec = { type: "character", control: "any", trait: "Ship" };
// Every Ship enemy in play: engaged with a player, in the staging area or in the Stormcaller's area.
const SHIP_ENEMY: PickSpec = { type: "enemy", control: "any", staging: true, inStormcallerArea: true, trait: "Ship" };
const ENGAGED_SHIP: PickSpec = { type: "enemy", control: "any", engaged: "you", trait: "Ship" };

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 904901 Flight of the Stormcaller Nightmare (setup card). A:2: while the players' stage is the Stormcaller's, the main quest stage has quest points plus the Stormcaller's hit points less its damage, read live (dcce.stormcallers-area-stages,
  // rr.hit-points); at another stage it does nothing.
  {
    id: "904901:constant:1",
    cardCode: "904901",
    lines: ["904901:A:2"],
    timing: "constant",
    condition: SAME_STAGE,
    instructions: [{ verb: "ModifyStat", stat: "questPoints", amount: { stat: "hitPoints", remaining: true, ofNamed: "Stormcaller" }, until: "whileSourceInPlay", target: "currentQuest" }],
  },

  // 904902 Raider of the Storm (a Corsair, not a Ship). A:1: while it is engaged with a player, each Ship enemy engaged with that player gets +1 Threat, +1 Attack and +1 Defense and contributes its Threat (as modified) to the staging total.
  {
    id: "904902:constant:1",
    cardCode: "904902",
    lines: ["904902:A:1"],
    timing: "constant",
    condition: { kind: "sourceIn", zone: "engaged" },
    instructions: [
      { verb: "ModifyStat", stat: "threat", amount: 1, until: "whileSourceInPlay", holders: ENGAGED_SHIP },
      { verb: "ModifyStat", stat: "attack", amount: 1, until: "whileSourceInPlay", holders: ENGAGED_SHIP },
      { verb: "ModifyStat", stat: "defense", amount: 1, until: "whileSourceInPlay", holders: ENGAGED_SHIP },
      { verb: "ModifyStat", stat: "engagedThreat", amount: 1, until: "whileSourceInPlay", holders: ENGAGED_SHIP },
    ],
  },

  // 904903 Tide-runner (Boarding 1 and Cannot have attachments are keyword lines). A:2: while the players are off-course it stays where it is and is also considered to be in the staging area (its Threat is in the total) and in the
  // Stormcaller's area (it counts there). A:3 (When Revealed): the first player either chooses a player to engage it (from the staging area, so Boarding resolves) or adds it to the Stormcaller's area, where it gains surge.
  { id: "904903:constant:2", cardCode: "904903", lines: ["904903:A:2"], timing: "constant", condition: OFF_COURSE, instructions: [{ verb: "ModifyStat", stat: "engagedThreat", amount: 1, until: "whileSourceInPlay", target: "self" }, { verb: "ModifyStat", stat: "inStormcallerAreaToo", amount: 1, until: "whileSourceInPlay", target: "self" }] },
  {
    id: "904903:whenRevealed:1",
    cardCode: "904903",
    lines: ["904903:A:3"],
    timing: "whenRevealed",
    instructions: [
      {
        verb: "Choose",
        who: "firstPlayer",
        options: [
          { id: "engage", instructions: [{ verb: "Pick", pick: { type: "player", control: "any" } }, { verb: "SwitchActor", to: "picked" }, { verb: "Engage", target: "self" }] },
          { id: "area", instructions: [{ verb: "MoveToStormcallerArea", target: "self" }, { verb: "GainSurge" }] },
        ],
      },
    ],
  },

  // 904904 Venom's Bite (Boarding 2 and Cannot have attachments are keyword lines). A:2: when a Sailing test discards it, once the test is over the heading decides: off-course it is put into play in the staging area, on-course in the Stormcaller's area
  // (put into play, not revealed: no When Revealed and no Boarding).
  {
    id: "904904:forced:1",
    cardCode: "904904",
    lines: ["904904:A:2"],
    timing: "forced",
    trigger: "discardedInSailingTest",
    subject: "self",
    instructions: [{ verb: "MoveEncounterCard", card: "self", to: "staging", when: OFF_COURSE }, { verb: "MoveToStormcallerArea", target: "self", when: ON_COURSE }],
  },

  // 904905 Sharp Jetties. A:1 (When Revealed): off-course it becomes the active location, the old one returning to the staging area; on-course it stays in the staging area. A:2: each time progress is placed on it, the first player chooses to remove that much
  // progress from the current quest (a side quest can be it: emce.side-quests-in-play) or to deal that much damage to each Ship objective (an option that changes nothing is not offered).
  { id: "904905:whenRevealed:1", cardCode: "904905", lines: ["904905:A:1"], timing: "whenRevealed", instructions: [{ verb: "MakeActive", target: "self", when: OFF_COURSE }] },
  {
    id: "904905:forced:1",
    cardCode: "904905",
    lines: ["904905:A:2"],
    timing: "forced",
    trigger: "progressPlaced",
    subject: "self",
    instructions: [
      {
        verb: "Choose",
        who: "firstPlayer",
        options: [
          { id: "quest", requires: { kind: "currentQuestProgress", is: "some" }, instructions: [{ verb: "RemoveProgressFromQuest", amount: { x: true }, current: true }] },
          { id: "damage", requires: { kind: "canPick", pick: SHIP_OBJECTIVE }, instructions: [{ verb: "DamageEach", amount: { x: true }, pick: SHIP_OBJECTIVE }] },
        ],
      },
    ],
  },

  // 904906 Cliffside Inlet. A:1: while it is in the staging area the main quest gets +2 quest points (each copy adds 2). A:2 (Travel): cards go from the top of the encounter deck to the discard pile until a Ship enemy is discarded (a deck that runs out is
  // shuffled with its discard pile first); that enemy is put into play in the Stormcaller's area. The Travel cost cannot be paid with no Ship enemy in the deck or its discard pile (rr.travel).
  { id: "904906:constant:1", cardCode: "904906", lines: ["904906:A:1"], timing: "constant", condition: { kind: "sourceIn", zone: "staging" }, instructions: [{ verb: "ModifyStat", stat: "questPoints", amount: 2, until: "whileSourceInPlay", target: "currentQuest" }] },
  {
    id: "904906:travel:1",
    cardCode: "904906",
    lines: ["904906:A:2"],
    timing: "travel",
    instructions: [{ verb: "DiscardUntil", type: "enemy", trait: "Ship", reshuffle: true }, { verb: "MoveToStormcallerArea", target: "picked" }],
  },

  // 904907 Dark and Stormy (Surge is a keyword; the Shadow line is read by a template). A:2 (When Revealed): 1 shadow card to each Ship enemy in play (engaged, in the staging area and in the Stormcaller's area); until the end of the round no shadow effect can be canceled.
  {
    id: "904907:whenRevealed:1",
    cardCode: "904907",
    lines: ["904907:A:2"],
    timing: "whenRevealed",
    instructions: [{ verb: "Each", pick: SHIP_ENEMY, instructions: [{ verb: "DealShadowTo", target: "picked", inPlay: true }] }, { verb: "ModifyStat", stat: "allShadowsUncancelable", amount: 1, until: "endOfRound", target: "table" }],
  },

  // 904908 Sahír's Getting Away!. A:1 (When Revealed): 1 progress on the Stormcaller's stage for each Ship enemy in its area, then the first player either shifts the heading off-course or adds 8 Threat to the staging area until the end of the phase
  // (an option that changes nothing is not offered: at the worst heading only the Threat). A:2 (Shadow): if the attack dealt damage to a Ship objective, 1 progress on the Stormcaller's stage.
  {
    id: "904908:whenRevealed:1",
    cardCode: "904908",
    lines: ["904908:A:1"],
    timing: "whenRevealed",
    instructions: [
      { verb: "PlaceProgressOnStormcaller", amount: 1, perShipInArea: true },
      {
        verb: "Choose",
        who: "firstPlayer",
        options: [
          { id: "heading", requires: CAN_SHIFT, instructions: [{ verb: "ShiftHeading", direction: "offCourse" }] },
          { id: "threat", instructions: [{ verb: "ModifyStat", stat: "moreStagingThreat", amount: 8, until: "endOfPhase", target: "table" }] },
        ],
      },
    ],
  },
  {
    id: "904908:shadow:1",
    cardCode: "904908",
    lines: ["904908:A:2"],
    timing: "shadow",
    instructions: [{ verb: "AfterAttack", instructions: [{ verb: "PlaceProgressOnStormcaller", amount: 1, when: { kind: "all", conditions: [{ kind: "dealt", min: 1 }, { kind: "matches", card: "other", pick: SHIP_OBJECTIVE }] } }] }],
  },
];

export const AUTHORED_REPLACES: readonly string[] = [];
