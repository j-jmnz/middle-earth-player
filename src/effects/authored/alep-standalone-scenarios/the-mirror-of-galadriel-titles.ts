import type { Effect, Instruction } from "../../../catalog/boundary.ts";

// The Scenario and Villain objectives and the Wave objectives that flip to a Title treachery (docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md, The Mirror of Galadriel). A Title treachery reveals its Commander (a set-aside enemy), attaches to it and counts as a Title attachment
// with the text it prints: the traits Wave N and Commander, hit points Per Player, and a Forced effect that removes the title from the game when the Commander is destroyed.
// Rules: alep.the-mirror-of-galadriel-modular, alep.faq-the-mirror-of-galadriel-decks (data/rules/entries.json).
const WHILE = { until: "whileSourceInPlay" } as const;
const GONDOR_HERO = { type: "hero", control: "any", trait: "Gondor" } as const;
const ANY_HERO = { type: "hero", control: "any" } as const;
const CAN_PICK_GONDOR = { kind: "canPick", pick: GONDOR_HERO } as const;
const ONE_RING = "505044";
const RING_ATTACHMENT = { type: "objective" as const, control: "any" as const, names: ["The One Ring"] };

// A Commander and its title: the title treachery adds the enemy and attaches to it (When Revealed); as a Title attachment it gives the enemy its traits and hit points; when the enemy leaves play the title leaves the game.
// `before` runs first in the When Revealed; `engage` puts the enemy into play engaged with the first player (505039) in place of the staging area; `also` joins the constants of the attachment; `leave` replaces what the Forced effect does and when it hears the Commander go.
type TitleOptions = { readonly plain?: boolean; readonly unique?: boolean; readonly before?: readonly Instruction[]; readonly engage?: boolean; readonly also?: readonly Instruction[]; readonly leave?: { readonly instructions: Instruction[] }; readonly extra?: readonly Effect[] };
function title(code: string, enemy: string, name: string, wave: "Wave 1" | "Wave 2", perPlayer: number, line: string, options: TitleOptions = {}): readonly Effect[] {
  const add: Instruction[] = options.engage ? [{ verb: "ForEachPlayer", order: "firstFirst", limit: 1, instructions: [{ verb: "EngageSetAside", code: enemy }] }] : [{ verb: "AddSetAsideToStaging", code: enemy }];
  const attach: Instruction[] = [...(options.before ?? []), ...add, { verb: "AttachSelfToNamed", name }, { verb: "ShowSideB" }];
  const leave = options.leave
    ? ({ id: `${code}:forced:1`, cardCode: code, lines: [line], timing: "forced", trigger: "hostDestroyed", instructions: options.leave.instructions } satisfies Effect)
    : ({ id: `${code}:forced:1`, cardCode: code, lines: [line], timing: "forced", trigger: "hostDestroyed", instructions: [{ verb: "RemoveSourceFromGame" }] } satisfies Effect);
  return [
    { id: `${code}:whenRevealed:1`, cardCode: code, lines: [line], timing: "whenRevealed", instructions: attach },
    {
      id: `${code}:constant:1`,
      cardCode: code,
      lines: [line],
      timing: "constant",
      instructions: [
        options.plain ? { verb: "CountsAs", cardType: "attachment" } : { verb: "CountsAs", cardType: "attachment", trait: "Title" },
        ...(options.unique ? [{ verb: "ModifyStat" as const, stat: "grantedUnique" as const, amount: 1, ...WHILE, target: "host" as const }] : []),
        { verb: "GrantTrait", trait: wave },
        { verb: "GrantTrait", trait: "Commander" },
        { verb: "ModifyStat", stat: "hitPoints", amount: { players: true, times: perPlayer }, ...WHILE, target: "host" },
        ...(options.also ?? []),
      ],
    },
    leave,
    ...(options.extra ?? []),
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
      { verb: "TriggerRingAttached" },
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
  ...title("505021", "01090", "Chieftan Ufthak", "Wave 1", 2, "505021:B:1", { unique: true }),
  // 505021:B:1 too: Forced: after an enemy engages a player, that player either retreats 2 or places 1 resource on Chieftan Ufthak.
  {
    id: "505021:forced:2",
    cardCode: "505021",
    lines: ["505021:B:1"],
    timing: "forced",
    trigger: "engaged",
    instructions: [{ verb: "Choose", who: "actor", options: [{ id: "retreat", instructions: [{ verb: "Retreat", amount: 2 }] }, { id: "resource", instructions: [{ verb: "PlaceResourceTokens", amount: 1, on: "host" }] }] }],
  },
  ...title("505029", "300033", "Dunland Chieftain", "Wave 1", 1, "505029:B:1", { plain: true }),
  // 505035 Raider Commander. B:1 (its Forced effect is in the Commanders' records) a Title on Captain Sahír.
  ...title("505035", "11076", "Captain Sahír", "Wave 2", 4, "505035:B:1"),
  // 505038 Steel Crown. B:1 When Revealed: Exhaust The One Ring; add The Witch-king to the staging area and attach this to him. The One Ring cannot ready. Forced: When The Witch-king is destroyed, add it to the victory display and remove this from the game.
  ...title("505038", "141068", "The Witch-king", "Wave 2", 3, "505038:B:1", {
    plain: true,
    before: [{ verb: "Pick", pick: RING_ATTACHMENT }, { verb: "Exhaust", target: { kind: "picked" } }],
    also: [{ verb: "ModifyStat", stat: "cannotReady", amount: 1, ...WHILE, holders: RING_ATTACHMENT }],
    leave: { instructions: [{ verb: "AddToVictory", target: "other" }, { verb: "RemoveSourceFromGame" }] },
  }),
  // 505039 Uruk-hai Commander. B:1 When Revealed: put Uglúk into play engaged with the first player and attach this to him. Action: Any player may retreat X to give an enemy engaged with them -X toughness until the end of the phase. Forced: When Uglúk is destroyed, remove this from the game.
  ...title("505039", "143023", "Uglúk", "Wave 2", 3, "505039:B:1", {
    engage: true,
    extra: [
      {
        id: "505039:action:1",
        cardCode: "505039",
        lines: ["505039:B:1"],
        timing: "action",
        condition: { kind: "canPick", pick: { type: "enemy", control: "any", engaged: "you" } },
        instructions: [{ verb: "ChooseX", min: 1, max: [10] }, { verb: "Retreat", amount: { x: true } }, { verb: "Pick", pick: { type: "enemy", control: "any", engaged: "you" } }, { verb: "ModifyStat", stat: "toughness", amount: { x: true, negative: true }, until: "endOfPhase", target: "picked" }],
      },
    ],
  }),
  // 505041 Darkling Dour-wolf. B:1 When Revealed: put Great Wolf into play engaged with the first player and attach this to it. Forced: When Great Wolf is destroyed, add it to the victory display and remove this from the game.
  ...title("505041", "307039", "Great Wolf", "Wave 2", 4, "505041:B:1", { engage: true, leave: { instructions: [{ verb: "AddToVictory", target: "other" }, { verb: "RemoveSourceFromGame" }] } }),
];
