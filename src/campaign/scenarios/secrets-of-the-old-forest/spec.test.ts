// Rules: rr.forced, rr.reveal, rr.shadow-effects, rr.engaged, rr.damage, rr.explored, rr.travel, rr.the-word-choose, rr.attachment-cards, rr.quest-advancement.
import { expect } from "vitest";

import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { fightEnemy, idOf, resolveRecords, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import { answer, attachedTo, attack, cardSpecs, count, damageOn, endPhase, endRound, exhausted, flag, offers, resolve, reveal, resourcesOn, stat, threat, committed, won, zone, type Row } from "../../../../test/harness/card-spec.ts";

// Card specs for Secrets of the Old Forest (fell-summer part 3): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards).
// `cardSpecs` runs each row again with the records of its line removed and fails a row that still passes (docs/agents/agent-brief.md, Scenario procedure, Tests).
// The stand-ins: heroes dh1 and dh2 (and dh3 for the second seat), 2 Willpower, 2 Attack, 2 Defense, 6 hit points; `f3` an enemy of 1 Attack; `ally`, `attachment` and `event` player cards. 307103 is the stage on the table unless the row names another.
const [POPLAR, WOODS, MAGGOT, WILLOW, VALLEY, SEA, PINES, OAKS, BRAMBLES, NAMELESS, SCION] = ["307080", "307081", "307082", "307083", "307084", "307085", "307086", "307087", "307088", "307089", "307090"];
const [TOM, CLAW, SWAYING, SONG, TRACKS, ILL_WILL] = ["307091", "307092", "307093", "307094", "307095", "307096"];
const [SIGN, HEART, FOREST_HEART] = ["307103", "307104", "307105"];
// The players must travel if able (307103:B:1), so a row that plays to the end of a round has an active location already.
const busy = (...staging: string[]) => ({ ...inStaging(...staging), active: POPLAR! });
const inStaging = (...staging: string[]) => ({ staging: [WOODS!, ...staging] });
const shadowOn = (shadow: string, layout: NonNullable<Row["layout"]> = {}) => ({ layout: { ...inStaging(), deck: ["f0", "f0"], ...layout }, act: attack("f3", { shadow }) });

const ROWS: readonly Row[] = [
  { line: "307080:A:1", name: "X is 20 per player", layout: { seats: 2, stage: FOREST_HEART, ...inStaging(), active: POPLAR }, act: endPhase, expect: stat(POPLAR!, "questPoints", 40) },
  { line: "307081:A:2", name: "a location joins staging when few are left there", layout: { ...inStaging(), active: { code: VALLEY!, progress: 19 }, setAside: [POPLAR!], deck: ["f0", OAKS!] }, act: reveal(TOM!), expect: zone(OAKS!, "staging") },
  { line: "307082:A:2", name: "the first player gains control", layout: { phase: "Planning", ...inStaging(MAGGOT!) }, act: endPhase, expect: zone(MAGGOT!, "play") },
  { line: "307082:A:3", name: "heals 1 damage from a character", layout: { ...inStaging(), play: [MAGGOT!, { code: "ally", damage: 1 }] }, act: [resolve(MAGGOT!, "action"), answer("ally")], expect: damageOn("ally", 0) },
  { line: "307083:A:1", name: "takes an ally facedown", layout: { ...inStaging(), play: ["ally"] }, act: reveal(WILLOW!), expect: zone("ally", "under") },
  { line: "307083:A:2", name: "gives the ally back exhausted when explored", layout: { ...inStaging({ code: WILLOW!, progress: 9 } as never), under: [{ code: "ally", to: WILLOW! }] }, act: reveal(TOM!), expect: [zone("ally", "play"), exhausted("ally")] },
  { line: "307083:A:3", name: "discards an ally", ...shadowOn(WILLOW!, { play: ["ally"] }), expect: zone("ally", "discard") },
  // Each seat from 28: the empty quest phase fails by the Threat in staging (Withywindle Valley 4), the refresh phase adds 1, and the Forced adds 1.
  { line: "307084:A:1", name: "each player raises threat at the end of the round", layout: { seats: 2, ...busy(VALLEY!) }, act: endRound, expect: [threat(34), threat(34, 1)] },
  { line: "307084:A:2", name: "the defending player raises threat when it attacks", layout: { ...inStaging() }, act: attack(VALLEY!), expect: threat(29) },
  { line: "307085:A:1", name: "a resource is discarded at the end of the round", layout: { ...busy(SEA!), heroResources: 3 }, act: endRound, expect: resourcesOn("dh1", 3) },
  { line: "307085:A:2", name: "its attack adds the top location to the staging area", layout: { deck: [OAKS!, "f0"] }, act: attack(SEA!, { shadow: "f0" }), expect: zone(OAKS!, "staging") },
  { line: "307086:A:1", name: "a character is exhausted at the end of the round", layout: busy(PINES!), act: endRound, expect: exhausted("dh1") },
  { line: "307086:A:2", name: "+1 Attack for each engaged location", layout: { ...inStaging(), engaged: [PINES!, SEA!] }, act: attack(PINES!), expect: damageOn("dh1", 5) },
  { line: "307086:A:3", name: "+2 Attack", ...shadowOn(PINES!), act: [attack("f3", { shadow: PINES! }), answer("attack")], expect: damageOn("dh1", 1) },
  { line: "307087:A:1", name: "X damage to an ally of the first player at the end of the round", layout: { stage: HEART, ...busy(OAKS!), play: ["ally"] }, act: endRound, expect: zone("ally", "discard") },
  { line: "307087:A:2", name: "X damage to an ally when it attacks", layout: { ...inStaging(), play: ["ally"] }, act: attack(OAKS!), expect: damageOn("ally", 1) },
  { line: "307088:A:1", name: "1 damage to a hero at the end of the round", layout: { seats: 2, ...busy(BRAMBLES!) }, act: endRound, expect: [damageOn("dh1", 1), damageOn("dh3", 1)] },
  { line: "307088:A:2", name: "1 damage to the declared defender", layout: inStaging(), act: attack(BRAMBLES!), expect: damageOn("dh1", 2) },
  { line: "307088:A:3", name: "X damage among your characters", ...shadowOn(BRAMBLES!, { stage: HEART }), act: [attack("f3", { shadow: BRAMBLES! }), answer("dh2"), answer("dh2")], expect: damageOn("dh2", 2) },
  { line: "307089:A:1", name: "an event is discarded at the end of the round", layout: { ...busy(NAMELESS!), hand: ["event"] }, act: endRound, expect: zone("event", "discard") },
  { line: "307089:A:2", name: "an event is discarded when it attacks", layout: { ...inStaging(), hand: ["event"] }, act: attack(NAMELESS!), expect: zone("event", "discard") },
  { line: "307089:A:3", name: "+X Attack", ...shadowOn(NAMELESS!, { stage: HEART }), expect: damageOn("dh1", 1) },
  { line: "307090:A:1", name: "the first player discards an attachment at the end of the round", layout: { ...busy(SCION!), attached: [{ code: "attachment", to: "dh1" }] }, act: endRound, expect: zone("attachment", "discard") },
  { line: "307090:A:2", name: "an attachment leaves the defender", layout: { ...inStaging(), attached: [{ code: "attachment", to: "dh1" }] }, act: attack(SCION!), expect: zone("attachment", "discard") },
  { line: "307090:A:2", name: "an encounter attachment on the defender stays", layout: { ...inStaging(), attached: [{ code: SONG!, to: "dh1", encounter: true }, { code: "attachment", to: "dh1" }] }, act: attack(SCION!), expect: [attachedTo(SONG!, "dh1"), zone("attachment", "discard")] },
  { line: "307091:A:2", name: "10 progress on a location, then the victory display", layout: { ...inStaging(SEA!), deck: ["f0", "f0"] }, act: reveal(TOM!), expect: [zone(TOM!, "victory"), zone(SEA!, "encounterDiscard")] },
  { line: "307091:A:3", name: "the shadow resolves the When Revealed", ...shadowOn(TOM!, { staging: [WOODS!, SEA!] }), act: [attack("f3", { shadow: TOM! }), answer("location")], expect: zone(TOM!, "victory") },
  { line: "307092:A:2", name: "the marked location cannot become active and has +2 Threat", layout: { phase: "Planning", ...inStaging(SEA!), attached: [{ code: CLAW!, to: SEA!, encounter: true }] }, act: endPhase, expect: [stat(SEA!, "threat", 4), flag(SEA!, "cannotBecomeActive")] },
  { line: "307092:A:3", name: "attaches to the location with the lowest Threat", layout: inStaging(VALLEY!, SEA!), act: reveal(CLAW!), expect: attachedTo(CLAW!, SEA!) },
  { line: "307093:A:2", name: "the active location attacks the first player", layout: { ...inStaging(), active: VALLEY, deck: ["f0", "f0"] }, act: reveal(SWAYING!), expect: threat(29) },
  { line: "307094:A:1", name: "the hero does not ready in the refresh phase", layout: { ...inStaging(), exhaustedCards: ["dh1", "dh2"], attached: [{ code: SONG!, to: "dh1", encounter: true }] }, act: endRound, expect: [exhausted("dh1"), exhausted("dh2", false)] },
  { line: "307094:A:2", name: "attaches to a hero of the first player and takes him from the quest", layout: { ...inStaging(), committed: ["dh1"] }, act: reveal(SONG!), expect: [attachedTo(SONG!, "dh1"), committed("dh1", false)] },
  { line: "307094:A:3", name: "exhausts a hero", layout: inStaging(), act: resolve(SONG!, "shadow"), expect: exhausted("dh1") },
  { line: "307095:A:2", name: "the marked location cannot become active and has +10 quest points", layout: { phase: "Planning", ...inStaging(SEA!), attached: [{ code: TRACKS!, to: SEA!, encounter: true }] }, act: endPhase, expect: [stat(SEA!, "questPoints", 15), flag(SEA!, "cannotBecomeActive")] },
  { line: "307095:A:3", name: "attaches to the location with the highest Threat", layout: inStaging(SEA!, VALLEY!), act: reveal(TRACKS!), expect: attachedTo(TRACKS!, VALLEY!) },
  { line: "307096:A:2", name: "+1 Threat on each location", layout: { phase: "Planning", ...inStaging(ILL_WILL!, SEA!) }, act: endPhase, expect: stat(SEA!, "threat", 3) },
  { line: "307103:A:1", name: "each player adds a different location", layout: { seats: 2, ...inStaging(), deck: [SEA!, SEA!, OAKS!, "f0"] }, act: resolve(SIGN!, "setup"), expect: [count(SEA!, "staging", 1), count(OAKS!, "staging", 1)] },
  { line: "307103:B:1", name: "the players must travel", layout: { phase: "Travel", ...inStaging(SEA!) }, act: endPhase, expect: offers("Travel") },
  { line: "307103:B:2", name: "an explored non-unique location is attached to Poplar", layout: { ...inStaging(), setAside: [POPLAR!], active: { code: VALLEY!, progress: 19 }, deck: ["f0", "f0"] }, act: reveal(TOM!), expect: attachedTo(VALLEY!, POPLAR!) },
  { line: "307104:B:2", name: "the players must travel", layout: { stage: HEART, phase: "Travel", ...inStaging(SEA!) }, act: endPhase, expect: offers("Travel") },
  { line: "307104:A:1", name: "a non-unique location engages a player with none", layout: { stage: HEART, ...inStaging(), deck: [WILLOW!, OAKS!, "f0"] }, act: resolve(HEART!, "whenRevealed", HEART!), expect: zone(OAKS!, "engaged") },
  { line: "307104:B:3", name: "advances at the fourth attachment", layout: { stage: HEART, ...inStaging(), setAside: [POPLAR!], active: { code: VALLEY!, progress: 19 }, attached: [{ code: SEA!, to: POPLAR!, encounter: true }, { code: PINES!, to: POPLAR!, encounter: true }, { code: OAKS!, to: POPLAR!, encounter: true }] }, act: reveal(TOM!), expect: [attachedTo(VALLEY!, POPLAR!), zone(FOREST_HEART!, "questStage")] },
  { line: "307105:A:1", name: "Grey Lady Poplar becomes the active location", layout: { stage: FOREST_HEART, ...inStaging(), setAside: [POPLAR!] }, act: resolve(FOREST_HEART!, "whenRevealed", FOREST_HEART!), expect: zone(POPLAR!, "activeLocation") },
  { line: "307105:B:1", name: "Poplar is considered engaged with each player", layout: { stage: FOREST_HEART, phase: "Planning", ...inStaging(), active: POPLAR }, act: endPhase, expect: flag(POPLAR!, "engagedWithAll") },
  { line: "307105:B:2", name: "engagement costs 20 less", layout: { stage: FOREST_HEART, phase: "Planning", ...inStaging(SEA!), active: POPLAR }, act: endPhase, expect: stat(SEA!, "engagementCost", 30) },
  { line: "307105:B:2", name: "non-unique enemies return after combat", layout: { stage: FOREST_HEART, phase: "Combat", ...inStaging(), active: POPLAR, engaged: [SEA!] }, act: endPhase, expect: zone(SEA!, "staging") },
  { line: "307105:B:3", name: "exploring Poplar wins", layout: { stage: FOREST_HEART, ...inStaging(), active: { code: POPLAR!, progress: 10 } }, act: reveal(TOM!), expect: won },
];

cardSpecs("secrets-of-the-old-forest", ROWS);

// Veteran Eagle (302041) has the Creature trait: the heal is followed by a ready, which the ally without the trait does not get.
lineSpec("307082:A:3", "a healed Creature readies, another character does not", (effects) => {
  const healed = (code: string): { damage: number; exhausted: boolean } => {
    const made = tableFromLayout("secrets-of-the-old-forest", { play: [MAGGOT!, { code, damage: 1 }], exhaustedCards: [code] }, { effects, extra: ["302041"] });
    const done = resolveRecords(made.state, made.ctx, MAGGOT!, "action", idOf(made.state, MAGGOT!), () => idOf(made.state, code)).state;
    const card = done.cards[idOf(done, code)]!;
    return { damage: card.damage, exhausted: card.exhausted };
  };
  expect(healed("302041")).toEqual({ damage: 0, exhausted: false });
  expect(healed("ally")).toEqual({ damage: 0, exhausted: true });
});

lineSpec("307086:A:3", "or the attacking enemy attacks again", (effects) => {
  const made = (layout: NonNullable<Row["layout"]>) => {
    const table = tableFromLayout("secrets-of-the-old-forest", layout, { effects });
    return { ...table, hero: idOf(table.state, "dh1"), hero2: idOf(table.state, "dh2") };
  };
  const { run } = fightEnemy(made, PINES!, "f3", {}, { pick: () => "again" });
  expect(run.steps.filter((step) => step.kind === "attack")).toHaveLength(2);
});
