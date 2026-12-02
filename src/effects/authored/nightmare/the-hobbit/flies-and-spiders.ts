import type { Condition, Effect, PickSpec } from "../../../../catalog/boundary.ts";

// Flies and Spiders Nightmare (deck 9058, data/printed/nightmare.json). The setup card's A:1 and its side B are the deck-building text (inert). A:2: each player gives 1 poison to a hero he controls as the game starts. The cards use the poison family (src/rules/families/poison,
// src/catalog/families/poison.ts) and the vocabulary of the box's records (../../the-hobbit/flies-and-spiders.ts). The readings are in docs/scenarios/the-hobbit/flies-and-spiders.md (Nightmare).
// Rules: hob.venom-poison, hob.unconscious-characters, hob.staging-area-creating, hob.setup-flies-and-spiders, rr.setup, rr.forced, rr.shadow-effects, rr.defending-player, rr.first-player, rr.effects, rr.travel, rr.step-4-2, rr.blank, rr.attachment-cards, rr.reveal, rr.cannot,
// rr.modifiers, rr.step-6-4-2, faq.additional-attacks, faq.lasting-effects (data/rules/entries.json).
const IN_ACTIVE_LOCATION: Condition = { kind: "sourceIn", zone: "activeLocation" };
const EXPLORED: Condition = { kind: "subjectExplored" };

// The characters of the players who share the source's staging area (hob.staging-area-creating).
const CHARACTER_HERE: PickSpec = { type: "character", control: "any", atStage: true };
const POISONED_HERE: PickSpec = { ...CHARACTER_HERE, poisoned: true };
// "A hero he controls" that can still be poisoned (an unconscious one cannot be).
const MY_POISONABLE_HERO: PickSpec = { type: "hero", control: "you", unconscious: false };
const HERO_HERE: PickSpec = { type: "hero", control: "any", atStage: true, unconscious: false };
const PLAYER_WITH_DECK: PickSpec = { type: "player", control: "any", atStage: true, deckHasCards: true, unconscious: false, who: "firstPlayer" };
const THIS_ENEMY: PickSpec = { type: "enemy", control: "any", isSource: true };
const canPick = (pick: PickSpec) => ({ kind: "canPick" as const, pick });

const venom = (code: string, line: string): Effect => ({ id: `${code}:constant:1`, cardCode: code, lines: [line], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "venom", amount: 1, until: "whileSourceInPlay", target: "self" }] });

export const AUTHORED_EFFECTS: readonly Effect[] = [
  // 905801 setup card. A:2: once the hands are drawn each player, the first player first, chooses 1 of his heroes that can take it and gives it 1 poison (a player with none eligible gives none).
  {
    id: "905801:setup:1",
    cardCode: "905801",
    lines: ["905801:A:2"],
    timing: "setup",
    instructions: [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "Pick", pick: MY_POISONABLE_HERO, when: canPick(MY_POISONABLE_HERO) }, { verb: "GivePoison", target: "picked", when: canPick(MY_POISONABLE_HERO) }] }],
  },

  // 905802 Attercop. Venom. A:2: -1 engagement cost for each poison in play, counted as it changes. A:3: a character with poison cannot be declared as an attacker or a defender against it.
  venom("905802", "905802:A:1"),
  { id: "905802:constant:2", cardCode: "905802", lines: ["905802:A:2"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "engagementCost", amount: { poisonInPlay: true, negative: true }, until: "whileSourceInPlay", target: "self" }] },
  { id: "905802:constant:3", cardCode: "905802", lines: ["905802:A:3"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "noPoisonedFighters", amount: 1, until: "whileSourceInPlay", target: "self" }] },

  // 905803 Venomous Spider. Venom. A:2: the character declared as a defender against it gets 1 poison. A:3 (Shadow): 2 poison to the defending character (none when the attack is undefended).
  venom("905803", "905803:A:1"),
  { id: "905803:forced:1", cardCode: "905803", lines: ["905803:A:2"], timing: "forced", trigger: "declaredDefender", subject: { type: "character", control: "any" }, condition: { kind: "matches", card: "other", pick: THIS_ENEMY }, instructions: [{ verb: "GivePoison", target: "subject" }] },
  { id: "905803:shadow:1", cardCode: "905803", lines: ["905803:A:3"], timing: "shadow", instructions: [{ verb: "GivePoison", amount: 2, target: "defender" }] },

  // 905804 Dark Colony. A:1: while it is the active location a poisoned character cannot ready. A:2 (Travel): the first player picks the player of the area who pays; he gives 1 poison to a hero he controls; with no player able the players cannot travel here.
  { id: "905804:constant:1", cardCode: "905804", lines: ["905804:A:1"], timing: "constant", condition: IN_ACTIVE_LOCATION, instructions: [{ verb: "ModifyStat", stat: "cannotReady", amount: 1, until: "whileSourceInPlay", holders: POISONED_HERE }] },
  {
    id: "905804:travel:1",
    cardCode: "905804",
    lines: ["905804:A:2"],
    timing: "travel",
    instructions: [{ verb: "Pick", pick: PLAYER_WITH_DECK }, { verb: "ActAs", who: "pickedPlayer" }, { verb: "Pick", pick: MY_POISONABLE_HERO }, { verb: "GivePoison", target: "picked" }],
  },

  // 905805 Mirkwood Path. A:1: its Threat is the poison in play. A:2: when it is explored the first player makes 1 hero of the area unconscious. A:3 (Shadow): +1 Attack for each poisoned character the defending player controls.
  { id: "905805:constant:1", cardCode: "905805", lines: ["905805:A:1"], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "threat", amount: { poisonInPlay: true }, until: "whileSourceInPlay", target: "self" }] },
  {
    id: "905805:forced:1",
    cardCode: "905805",
    lines: ["905805:A:2"],
    timing: "forced",
    trigger: "leftPlay",
    subject: "self",
    condition: { kind: "all", conditions: [EXPLORED, canPick(HERO_HERE)] },
    instructions: [{ verb: "Pick", pick: { ...HERO_HERE, who: "firstPlayer" } }, { verb: "MakeUnconscious", target: "picked" }],
  },
  { id: "905805:shadow:1", cardCode: "905805", lines: ["905805:A:3"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: { count: { type: "character", control: "you", poisoned: true } }, until: "endOfAttack", target: "attacker" }] },

  // 905806 Patch of Midnight. A:1: while it is the active location the text box of each poisoned character is blank (Traits stay). A:2 (Shadow): the defending player raises his threat by 1 for each poisoned character he controls.
  { id: "905806:constant:1", cardCode: "905806", lines: ["905806:A:1"], timing: "constant", condition: IN_ACTIVE_LOCATION, instructions: [{ verb: "ModifyStat", stat: "blankText", amount: 1, until: "whileSourceInPlay", holders: POISONED_HERE }] },
  { id: "905806:shadow:1", cardCode: "905806", lines: ["905806:A:2"], timing: "shadow", instructions: [{ verb: "RaiseThreat", amount: { count: { type: "character", control: "you", poisoned: true } }, who: "defendingPlayer" }] },

  // 905807 A Horrible Battle. A:1: each player, the first player first, gives 1 poison to each hero he controls when he can give it to every one, or reveals an encounter card (he must reveal when he cannot give it to all; he may choose either when he can).
  {
    id: "905807:whenRevealed:1",
    cardCode: "905807",
    lines: ["905807:A:1"],
    timing: "whenRevealed",
    instructions: [
      {
        verb: "ForEachPlayer",
        order: "firstFirst",
        instructions: [
          {
            verb: "Choose",
            who: "actor",
            options: [
              { id: "poison", requires: { kind: "canPoisonAllHeroes" }, instructions: [{ verb: "Each", pick: { type: "hero", control: "you" }, instructions: [{ verb: "GivePoison", target: "picked" }] }] },
              { id: "reveal", instructions: [{ verb: "RevealEncounter" }] },
            ],
          },
        ],
      },
    ],
  },
  // A:2 (Shadow): the attacking enemy makes an additional attack against the defending player after this one.
  { id: "905807:shadow:1", cardCode: "905807", lines: ["905807:A:2"], timing: "shadow", instructions: [{ verb: "AfterAttack", instructions: [{ verb: "ImmediateAttack" }] }] },

  // 905808 Spider Bite (surge is a keyword). A:2: the first player attaches it to a hero of the area that is not unconscious and has no Spider Bite (Limit 1 per hero); with none it is discarded. It counts as a Condition attachment: at the end of the refresh phase the attached
  // hero gets 1 poison; when the hero becomes unconscious it is discarded.
  {
    id: "905808:whenRevealed:1",
    cardCode: "905808",
    lines: ["905808:A:2"],
    timing: "whenRevealed",
    instructions: [{ verb: "Pick", pick: { ...HERO_HERE, who: "firstPlayer", hasAttachment: { names: ["Spider Bite"], none: true } } }, { verb: "AttachSelfToPicked" }],
  },
  { id: "905808:constant:1", cardCode: "905808", lines: ["905808:A:2"], timing: "constant", instructions: [{ verb: "CountsAs", cardType: "attachment", trait: "Condition" }] },
  { id: "905808:forced:1", cardCode: "905808", lines: ["905808:A:2"], timing: "forced", trigger: "endOfPhase", condition: { kind: "phase", is: "Refresh" }, instructions: [{ verb: "GivePoison", target: "host" }] },
  { id: "905808:forced:2", cardCode: "905808", lines: ["905808:A:2"], timing: "forced", trigger: "becameUnconscious", subject: "host", instructions: [{ verb: "Discard", target: { kind: "self" } }] },
];

export const AUTHORED_REPLACES: readonly string[] = [];
