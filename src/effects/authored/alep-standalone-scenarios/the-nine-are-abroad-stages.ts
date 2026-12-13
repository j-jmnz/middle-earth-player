import type { Condition, Effect, Instruction, PickSpec } from "../../../catalog/boundary.ts";

// The two quest stages (501011, 501012), the objectives (Shadows of Terror 501014, Dúnedain Tracker 501015, Chief of the Nine 501013) of The Nine are Abroad. Readings are in docs/scenarios/alep-standalone-scenarios/the-nine-are-abroad.md (Readings);
// the engine is the alep-standalone family's (src/rules/families/alep-standalone/regions). Epic Multiplayer Mode is not built: a line that names other groups has a record with no instructions (the app plays one group).
export const SEARCH_FOR_THE_NINE = "501011";
export const TO_MORDOR = "501012";
export const CHIEF_OF_THE_NINE = "501013";
export const SHADOWS_OF_TERROR = "501014";
export const DUNEDAIN_TRACKER = "501015";
const WHILE = { until: "whileSourceInPlay" } as const;
const NAZGUL_ENEMY: PickSpec = { type: "enemy", control: "any", staging: true, trait: "Nazgûl" };
const NAZGUL_IN_STAGING: PickSpec = { type: "enemy", control: "any", staging: true, stagingOnly: true, trait: "Nazgûl" };
// "Other Nazgûl enemies": the Witch-king this objective is attached to is not one of them (notHost).
const OTHER_NAZGUL: Condition = { kind: "count", pick: { ...NAZGUL_ENEMY, notHost: true }, min: 1 };
const PLAYERS_EXACTLY = (n: number): Condition => ({ kind: "count", pick: { type: "player", control: "any" }, min: n, max: n });
const flag = (stat: "nazgulImmuneAnywhere" | "immuneToSentinel", target: "table" | "host"): Instruction => ({ verb: "ModifyStat", stat, amount: 1, ...WHILE, target });
// "Nazgûl enemies are immune to player card effects and cannot be optionally engaged": the immunity holds in every zone (alep.faq-501014), the engagement bar in the staging area.
const NAZGUL_SHIELD: Instruction[] = [flag("nazgulImmuneAnywhere", "table"), { verb: "ModifyStat", stat: "cannotBeOptionallyEngaged", amount: 1, ...WHILE, holders: NAZGUL_IN_STAGING }];
// A hit point total of "10 hit points for each group, plus 5 hit points for each player": one record for each number of players, an amount that moves the printed 20 of every Nazgûl enemy (one group in the app).
const WITCH_KING_HIT_POINTS = ([[1, 5, true], [3, 5, false], [4, 10, false]] as const).map(([players, amount, subtract]): Effect => ({
  id: `${CHIEF_OF_THE_NINE}:constant:${players + 20}`,
  cardCode: CHIEF_OF_THE_NINE,
  lines: [`${CHIEF_OF_THE_NINE}:A:2`],
  timing: "constant",
  condition: PLAYERS_EXACTLY(players),
  instructions: [{ verb: "ModifyStat", stat: "hitPoints", amount, ...(subtract ? { subtract } : {}), ...WHILE, target: "host" }],
}));
// "Your group cannot deal it more than 5 Per Player damage per round": 5 damage for each number of players.
const WITCH_KING_DAMAGE_CAP = [1, 2, 3, 4].map((players): Effect => ({
  id: `${CHIEF_OF_THE_NINE}:constant:${players + 6}`,
  cardCode: CHIEF_OF_THE_NINE,
  lines: [`${CHIEF_OF_THE_NINE}:A:1`],
  timing: "constant",
  condition: PLAYERS_EXACTLY(players),
  instructions: [{ verb: "ModifyStat", stat: "damageCap", amount: 5 * players, ...WHILE, target: "host" }],
}));

export const STAGE_RECORDS: readonly Effect[] = [
  // 501011 Search for the Nine. A:1 Setup: the map is assembled and the first player marks the current region (alep.faq-the-nine-are-abroad-region-tie); Shadows of Terror goes into play and a player (the first player chooses) takes control of Dúnedain Tracker; each player finds a non-unique
  // location in the encounter deck and reveals it; the deck is shuffled. (Chief of the Nine is set aside by the piles.) B:1 after a third token on a region: the three go, the discard pile is shuffled into the deck and cards are discarded until a Nazgûl enemy is discarded, which is placed on that region with
  // no When Revealed effect. B:2 with a Nazgûl enemy in play (one group) the stage advances at the end of the phase.
  {
    id: `${SEARCH_FOR_THE_NINE}:setup:1`,
    cardCode: SEARCH_FOR_THE_NINE,
    lines: [`${SEARCH_FOR_THE_NINE}:A:1`],
    timing: "setup",
    instructions: [
      { verb: "AssembleMap" },
      { verb: "PlaceStartRegion" },
      { verb: "PutSetAsideInPlay", name: "Shadows of Terror", to: "firstPlayer" },
      { verb: "PutSetAsideInPlay", name: "Dúnedain Tracker", to: "anyPlayer" },
      { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "SearchReveal", type: "location", nonUnique: true, who: "actor", deckOnly: true }] },
      { verb: "ShuffleEncounterDeck" },
    ],
  },
  {
    id: `${SEARCH_FOR_THE_NINE}:forced:1`,
    cardCode: SEARCH_FOR_THE_NINE,
    lines: [`${SEARCH_FOR_THE_NINE}:B:1`],
    timing: "forced",
    trigger: "regionHoldsThree",
    instructions: [
      { verb: "RemoveRegionTokens", amount: 3, on: "event" },
      { verb: "ShuffleEncounterDiscard" },
      { verb: "DiscardUntil", type: "enemy", trait: "Nazgûl", reshuffle: true },
      { verb: "MoveEncounterCard", card: "picked", to: "staging" },
      { verb: "PlaceOnRegion", card: "picked", where: "event", track: true },
    ],
  },
  { id: `${SEARCH_FOR_THE_NINE}:triggered:1`, cardCode: SEARCH_FOR_THE_NINE, lines: [`${SEARCH_FOR_THE_NINE}:B:2`], timing: "triggered", trigger: "endOfPhase", condition: { kind: "count", pick: NAZGUL_ENEMY, min: 1 }, instructions: [{ verb: "AdvanceStage" }] },

  // 501012 To Mordor We Will Send Them. A:1 When Revealed: every token leaves the map, Shadows of Terror flips (Found side) and Chief of the Nine attaches to the Nazgûl enemy placed last, the Witch-king. B:1 sums damage of copies among groups: with one group it changes nothing.
  // B:2 investigating rumors is replaced by each player drawing 1 card. B:3 with no Nazgûl enemy in play the players win.
  { id: `${TO_MORDOR}:whenRevealed:1`, cardCode: TO_MORDOR, lines: [`${TO_MORDOR}:A:1`], timing: "whenRevealed", instructions: [{ verb: "RemoveRegionTokens", on: "every" }, { verb: "FlipToBack", target: SHADOWS_OF_TERROR }, { verb: "AttachSetAsideToLastNazgul", code: CHIEF_OF_THE_NINE }] },
  { id: `${TO_MORDOR}:constant:1`, cardCode: TO_MORDOR, lines: [`${TO_MORDOR}:B:1`], timing: "constant", instructions: [] },
  { id: `${TO_MORDOR}:forced:1`, cardCode: TO_MORDOR, lines: [`${TO_MORDOR}:B:2`], timing: "forced", trigger: "investigationBegins", instructions: [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "Draw", amount: 1 }] }] },
  { id: `${TO_MORDOR}:constant:3`, cardCode: TO_MORDOR, lines: [`${TO_MORDOR}:B:3`], timing: "constant", condition: { kind: "enemyInPlay", trait: "Nazgûl", is: false }, instructions: [{ verb: "WinGame" }] },

  // 501013 Chief of the Nine, attached to the Witch-king. A:1 +5 Threat and +2 Attack, its attacks ignore sentinel, at most 5 damage for each player in a round, and it stays in play while another Nazgûl enemy is. A:2 10 hit points for each group and 5 for each player.
  { id: `${CHIEF_OF_THE_NINE}:constant:1`, cardCode: CHIEF_OF_THE_NINE, lines: [`${CHIEF_OF_THE_NINE}:A:1`], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "threat", amount: 5, ...WHILE, target: "host" }, { verb: "ModifyStat", stat: "attack", amount: 2, ...WHILE, target: "host" }, flag("immuneToSentinel", "host")] },
  { id: `${CHIEF_OF_THE_NINE}:constant:2`, cardCode: CHIEF_OF_THE_NINE, lines: [`${CHIEF_OF_THE_NINE}:A:1`], timing: "constant", condition: OTHER_NAZGUL, instructions: [{ verb: "ModifyStat", stat: "indestructible", amount: 1, ...WHILE, target: "host" }] },
  ...WITCH_KING_DAMAGE_CAP,
  ...WITCH_KING_HIT_POINTS,

  // 501014 Shadows of Terror. A:1 and B:1 Nazgûl enemies are immune to player card effects and cannot be optionally engaged; B:1 the ones on the current region are considered engaged with each player. A:2 the first time a Nazgûl enemy is revealed each round the first player triggers its shadow effect.
  // B:2 after a Nazgûl enemy attacks it triggers its own shadow effect (for the player it attacked); B:3 at the end of the round each player triggers the Witch-king's.
  { id: `${SHADOWS_OF_TERROR}:constant:1`, cardCode: SHADOWS_OF_TERROR, lines: [`${SHADOWS_OF_TERROR}:A:1`], timing: "constant", instructions: NAZGUL_SHIELD },
  { id: `${SHADOWS_OF_TERROR}:forced:1`, cardCode: SHADOWS_OF_TERROR, lines: [`${SHADOWS_OF_TERROR}:A:2`], timing: "forced", trigger: "revealed", subject: NAZGUL_ENEMY, limit: "oncePerRound", instructions: [{ verb: "ResolveShadowEffect", of: "subject", by: "firstPlayer" }] },
  { id: `${SHADOWS_OF_TERROR}:constant:2`, cardCode: SHADOWS_OF_TERROR, lines: [`${SHADOWS_OF_TERROR}:B:1`], timing: "constant", instructions: NAZGUL_SHIELD },
  { id: `${SHADOWS_OF_TERROR}:constant:3`, cardCode: SHADOWS_OF_TERROR, lines: [`${SHADOWS_OF_TERROR}:B:1`], timing: "constant", instructions: (["engagedWithAll", "cannotBeEngaged", "attackableByAny"] as const).map((stat) => ({ verb: "ModifyStat" as const, stat, amount: 1, ...WHILE, holders: { ...NAZGUL_IN_STAGING, onCurrentRegion: true as const } })) },
  { id: `${SHADOWS_OF_TERROR}:forced:2`, cardCode: SHADOWS_OF_TERROR, lines: [`${SHADOWS_OF_TERROR}:B:2`], timing: "forced", trigger: "attackResolved", subject: NAZGUL_ENEMY, instructions: [{ verb: "ResolveShadowEffect", of: "subject", by: "actor" }] },
  { id: `${SHADOWS_OF_TERROR}:forced:3`, cardCode: SHADOWS_OF_TERROR, lines: [`${SHADOWS_OF_TERROR}:B:3`], timing: "forced", trigger: "endOfRound", instructions: [{ verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "ResolveShadowEffect", of: "witchKing", by: "actor" }] }] },

  // 501015 Dúnedain Tracker. A:1 cannot quest, removed from the game when it leaves play. A:2 Planning Action: exhaust it to reveal the bottommost location of the discard pile. A:3 Action: discard it to move 1 token from the current region to a neighboring region. Side B (Epic Multiplayer Mode)
  // reads the same, but for B:3, which names another group's map: one group has none, so it has no instructions.
  { id: `${DUNEDAIN_TRACKER}:constant:1`, cardCode: DUNEDAIN_TRACKER, lines: [`${DUNEDAIN_TRACKER}:A:1`, `${DUNEDAIN_TRACKER}:B:1`], timing: "constant", instructions: [{ verb: "ModifyStat", stat: "cannotQuest", amount: 1, ...WHILE }, { verb: "ModifyStat", stat: "removedWhenLeavesPlay", amount: 1, ...WHILE }] },
  { id: `${DUNEDAIN_TRACKER}:action:1`, cardCode: DUNEDAIN_TRACKER, lines: [`${DUNEDAIN_TRACKER}:A:2`, `${DUNEDAIN_TRACKER}:B:2`], timing: "action", condition: { kind: "all", conditions: [{ kind: "phase", is: "Planning" }, { kind: "canPick", pick: { type: "location", control: "any", from: "encounterDiscard" } }] }, cost: { kind: "exhaustSelf" }, instructions: [{ verb: "RevealBottomOfDiscard", type: "location" }] },
  { id: `${DUNEDAIN_TRACKER}:action:2`, cardCode: DUNEDAIN_TRACKER, lines: [`${DUNEDAIN_TRACKER}:A:3`], timing: "action", condition: { kind: "regionHasToken" }, cost: { kind: "discardSelf" }, instructions: [{ verb: "MoveRegionToken" }] },
  { id: `${DUNEDAIN_TRACKER}:action:3`, cardCode: DUNEDAIN_TRACKER, lines: [`${DUNEDAIN_TRACKER}:B:3`], timing: "action", condition: { kind: "not", condition: { kind: "count", pick: { type: "player", control: "any" }, min: 0 } }, cost: { kind: "discardSelf" }, instructions: [] },
];
