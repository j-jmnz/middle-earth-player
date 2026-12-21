import type { Effect, Instruction } from "../../../catalog/boundary.ts";

// The Scenario and Villain objectives and the Wave objectives that flip to a Title treachery (docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md, The Mirror of Galadriel). A Title treachery reveals its Commander (a set-aside enemy), attaches to it and counts as a Title attachment
// with the text it prints: the traits Wave N and Commander, hit points Per Player, and a Forced effect that removes the title from the game when the Commander is destroyed.
// Rules: alep.the-mirror-of-galadriel-modular, alep.faq-the-mirror-of-galadriel-decks (data/rules/entries.json).
const WHILE = { until: "whileSourceInPlay" } as const;
const GONDOR_HERO = { type: "hero", control: "any", trait: "Gondor" } as const;
const ANY_HERO = { type: "hero", control: "any" } as const;
const CAN_PICK_GONDOR = { kind: "canPick", pick: GONDOR_HERO } as const;
const ONE_RING = "505044";

// A Commander and its title: the title treachery adds the enemy and attaches to it (When Revealed); as a Title attachment it gives the enemy its traits and hit points; when the enemy leaves play the title leaves the game.
function title(code: string, enemy: string, name: string, wave: "Wave 1" | "Wave 2", perPlayer: number, line: string): readonly Effect[] {
  const attach: Instruction[] = [{ verb: "AddSetAsideToStaging", code: enemy }, { verb: "AttachSelfToNamed", name }];
  return [
    { id: `${code}:whenRevealed:1`, cardCode: code, lines: [line], timing: "whenRevealed", instructions: attach },
    {
      id: `${code}:constant:1`,
      cardCode: code,
      lines: [line],
      timing: "constant",
      instructions: [
        { verb: "CountsAs", cardType: "attachment", trait: "Title" },
        { verb: "GrantTrait", trait: wave },
        { verb: "GrantTrait", trait: "Commander" },
        { verb: "ModifyStat", stat: "hitPoints", amount: { players: true, times: perPlayer }, ...WHILE, target: "host" },
      ],
    },
    { id: `${code}:forced:1`, cardCode: code, lines: [line], timing: "forced", trigger: "hostLeftPlay", instructions: [{ verb: "RemoveSourceFromGame" }] },
  ];
}

export const TITLE_RECORDS: readonly Effect[] = [
  // 505020 The Ring Comes to Gondor. A:1 Setup: a Gondor hero if able (else any hero) of the first player's choice carries The One Ring, Tempting side up; the Gondor set is the encounter deck; the objective flips into the staging area.
  {
    id: "505020:setup:1",
    cardCode: "505020",
    lines: ["505020:A:1"],
    timing: "setup",
    instructions: [
      { verb: "Pick", pick: GONDOR_HERO, when: CAN_PICK_GONDOR },
      { verb: "Pick", pick: ANY_HERO, when: { kind: "not", condition: CAN_PICK_GONDOR } },
      { verb: "AttachObjectiveTo", code: ONE_RING, card: "picked" },
      { verb: "ShuffleSetAsideSet", set: "The Mirror of Galadriel - Gondor" },
      { verb: "ShuffleEncounterDeck" },
      { verb: "FlipIntoStaging" },
    ],
  },
  // 505043 The Dark Lord Beckons. A:1 Setup: Sauron stays set aside, the rest of the Sauron set is the Villain deck, and the objective flips into the staging area.
  {
    id: "505043:setup:1",
    cardCode: "505043",
    lines: ["505043:A:1"],
    timing: "setup",
    instructions: [{ verb: "BuildVillainDeck", set: "The Mirror of Galadriel - Sauron", except: "505057" }, { verb: "FlipIntoStaging" }],
  },
  ...title("505021", "01090", "Chieftan Ufthak", "Wave 1", 2, "505021:B:1"),
  // 505021:B:1 too: Forced: after an enemy engages a player, that player either retreats 2 or places 1 resource on Chieftan Ufthak.
  {
    id: "505021:forced:2",
    cardCode: "505021",
    lines: ["505021:B:1"],
    timing: "forced",
    trigger: "engaged",
    instructions: [{ verb: "Choose", who: "actor", options: [{ id: "retreat", instructions: [{ verb: "Retreat", amount: 2 }] }, { id: "resource", instructions: [{ verb: "PlaceResourceTokens", amount: 1, on: "host" }] }] }],
  },
  ...title("505029", "300033", "Dunland Chieftain", "Wave 1", 1, "505029:B:1"),
];
