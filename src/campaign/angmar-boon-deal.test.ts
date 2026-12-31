// Rules: mec109.setup, mec108.campaign-setup-the-dread-realm, rr.campaign-pool, ltp.campaign-pool (data/rules/entries.json); ledger lines 10157:A:1, 10166:B:1, 10167:A:1, 10167:A:3, 10193:A:2, 11197:B:1.
// The two boons of Deadmen's Dike (10166:B:1), from the Resolution's own record to the deal of a later scenario.
import { beforeAll, describe, expect, it } from "vitest";

import { recordInstructions } from "../catalog/scenario-data.ts";
import { EFFECTS } from "../effects/index.ts";
import { expectOk } from "../rules/core/test-fixture.ts";
import { legalIntents, reduce, startScenario, type ReduceContext, type ScenarioState } from "../rules/engine/reduce.ts";
import { settle } from "../rules/engine/machine.ts";
import { AFTER_HAND, type StartScenario } from "../rules/setup/setup.ts";
import { attachmentHostIds } from "../rules/player/attach.ts";
import { ENGINE_VERSION } from "../rules/engine/version.ts";
import { catalog, worldFor } from "../../test/harness/fixture-world.ts";
import { loadCampaign, loadScenario } from "../../scripts/data/load-scenarios.ts";
import { tableFromLayout } from "../../test/harness/scene-kit.ts";
import { realmLoadout, realmPlan, realmStart, realmWorld } from "../../test/scenarios/the-dread-realm/game.ts";
import { eriadorStart, eriadorWorld } from "../../test/scenarios/the-wastes-of-eriador/game.ts";

import { fixture, fixtureSave } from "./fixtures.ts";
import { applyResolution, emptyLog, poolCard, type CampaignLog, type PoolCard } from "./log.ts";
import { choiceSentence, resolutionView } from "./resolution-view.ts";
import { deal, restartSave, startOfSave } from "./session.ts";
import { NO_COPY_LIMITS } from "./wilderland.ts";
import { loadWorld, logCodes, type World } from "./world.ts";

const PENDANT = "10157";
const COURAGE = "10167";
// Lore of Ancient Arnor, a boon event of The Battle of Carn Dûm.
const LORE = "10190";
const AMARTHIUL = "Amarthiúl";
// The seeds The Wastes of Eriador's goldens win on.
const SEED = { 1: 2, 2: 10 } as const;

let eriador: ReduceContext;
let realm: ReduceContext;
let amarthiulHero: string;

beforeAll(async () => {
  eriador = (await eriadorWorld()).ctx;
  const world = await realmWorld("strong");
  realm = world.ctx;
  amarthiulHero = [...realm.cards.entries()].find(([, card]) => card.name === AMARTHIUL && card.type === "hero")?.[0] ?? "";
}, 240_000);

// Deadmen's Dike won: its whole Resolution record, the first player giving `code` to the last seat's first hero.
function afterDikeResolution(seats: 1 | 2, code: string): CampaignLog {
  const table = tableFromLayout("deadmens-dike", { seats, campaign: true, deckOf: Array.from({ length: seats }, () => "filler" as const) });
  let state = settle({ ...table.state, phase: "Quest", window: null, stageCleared: true, resolution: recordInstructions(EFFECTS, "10166", "resolution") }, table.ctx, []);
  const hero = state.seats[seats - 1]?.heroes[0] ?? "";
  state = expectOk(reduce(state, { type: "ChooseResolution", optionId: `${code}>${hero}` }, table.ctx)).state;
  // The table's heroes are stand-ins, so the log lists none and the next scenario's players write theirs.
  return { ...applyResolution(emptyLog(seats), "deadmens-dike", state, table.cards, NO_COPY_LIMITS), heroesBySeat: [] };
}

// The sentence the Resolution screen shows for the choice, before it is confirmed.
function choiceWords(seats: 1 | 2, code: string): string {
  const table = tableFromLayout("deadmens-dike", { seats, campaign: true, deckOf: Array.from({ length: seats }, () => "filler" as const) });
  const state = settle({ ...table.state, phase: "Quest", window: null, stageCleared: true, resolution: recordInstructions(EFFECTS, "10166", "resolution") }, table.ctx, []);
  const view = resolutionView(state, { effects: table.ctx.effects, cards: table.cards } as unknown as World);
  if (view.kind !== "choosing") throw new Error(view.kind);
  return choiceSentence(view, view.tiles.find((tile) => tile.code === code)!);
}

function kept(start: StartScenario, ctx: ReduceContext): ScenarioState {
  let state = startScenario(start, ctx);
  while (state.window?.kind === "mulligan") state = expectOk(reduce(state, { type: "Keep" }, ctx)).state;
  // What the Setup asks (a card the quest card reveals, its action windows), until the pool's Setup lines have resolved.
  for (let guard = 0; guard < 40 && (state.pendingAttach?.length || state.window?.kind === "choose" || state.window?.kind === "frameAction"); guard += 1) {
    const intents = legalIntents(state, ctx);
    const next = intents.find((intent) => intent.type === "Pass") ?? intents.findLast((intent) => intent.type === "Choose");
    if (!next || (next.type !== "Pass" && next.type !== "Choose")) break;
    state = expectOk(reduce(state, next, ctx)).state;
  }
  return state;
}

const copies = (state: ScenarioState, code: string) => Object.values(state.cards).filter((card) => card.code === code);
const hostName = (state: ScenarioState, ctx: ReduceContext, code: string) => ctx.cards.get(state.cards[copies(state, code)[0]?.host ?? ""]?.code ?? "")?.name;
const afterMulligan = (start: StartScenario) => start.seats.flatMap((seat) => seat.afterMulligan ?? []);
const marked = (log: CampaignLog): CampaignLog => ({ ...log, campaignPool: log.campaignPool.map((card) => (card.code === PENDANT || card.code === COURAGE ? { ...card, afterHand: true as const } : card)) });
// The Dread Realm with Amarthiúl as the first seat's first hero.
const withAmarthiul = (seats: 1 | 2) => realmLoadout(seats).map((seat, index) => (index === 0 ? { ...seat, heroes: [amarthiulHero, ...seat.heroes.slice(1)] } : seat));

describe("Deadmen's Dike's boons in the scenarios after it", () => {
  for (const seats of [1, 2] as const) {
    it(`10166:B:1 logs either boon for the player chosen, with no card shuffled in after the hand, ${seats} player(s)`, () => {
      for (const code of [COURAGE, PENDANT]) {
        const pooled = afterDikeResolution(seats, code).campaignPool.filter((card) => card.code === code);
        expect(pooled).toEqual([expect.objectContaining({ seat: seats - 1 })]);
        expect(pooled[0]?.afterHand).toBeUndefined();
      }
    });

    it(`10167:A:1 attaches Amarthiúl's Courage to Amarthiúl at the Setup, ${seats} player(s), also from a log that marked it`, () => {
      const log = afterDikeResolution(seats, COURAGE);
      for (const written of [log, marked(log)]) {
        const start = eriadorStart(seats, SEED[seats], "Normal", undefined, written);
        expect(afterMulligan(start)).not.toContain(`${AFTER_HAND}${COURAGE}`);
        const state = kept(start, eriador);
        expect(copies(state, COURAGE)).toHaveLength(1);
        expect(hostName(state, eriador, COURAGE)).toBe(AMARTHIUL);
      }
    });

    it(`10167:A:1 removes it from the game when Amarthiúl is not in play, and attaches it to the hero Amarthiúl, ${seats} player(s)`, () => {
      const log = marked(afterDikeResolution(seats, COURAGE));
      const without = kept(realmStart(seats, 1, "Normal", undefined, log), realm);
      expect(copies(without, COURAGE).map((card) => card.zone)).toEqual(["removed"]);
      const with_ = kept(realmStart(seats, 1, "Normal", undefined, log, undefined, { loadout: withAmarthiul(seats) }), realm);
      expect(hostName(with_, realm, COURAGE)).toBe(AMARTHIUL);
    });

    it(`10157:A:1 shuffles Iârion's Pendant into the deck before the starting hand, ${seats} player(s), also from a log that marked it`, () => {
      const log = afterDikeResolution(seats, PENDANT);
      for (const written of [log, marked(log)]) {
        const start = eriadorStart(seats, 2, "Normal", undefined, written);
        expect(afterMulligan(start)).not.toContain(`${AFTER_HAND}${PENDANT}`);
        expect(start.seats[seats - 1]?.deck).toContain(PENDANT);
      }
    });

    it(`10193:A:2 offers the Pendant to the boon search and not Amarthiúl's Courage, ${seats} player(s)`, () => {
      const log = marked(afterDikeResolution(seats, PENDANT));
      const pooled: CampaignLog = { ...log, campaignPool: [...log.campaignPool, poolCard(realm.cards.get(COURAGE)!, COURAGE, null, 0)] };
      const offered = Array.from({ length: seats }, (_, seat) => (seat === seats - 1 ? PENDANT : "skip"));
      // With one player the search offers the Pendant alone; with two, seat 1 holds only the Courage and is not asked.
      const plan = realmPlan(seats, pooled, seats === 1 ? offered : [PENDANT]);
      expect(plan.seats[seats - 1]?.afterMulligan).toContain(PENDANT);
      expect(() => realmPlan(seats, pooled, [COURAGE])).toThrow();
      // The Courage stays in its seat's deck, where its own Setup finds it.
      expect(plan.seats[0]?.deck).toContain(COURAGE);
    });
  }

  it("10167:A:3 readies Amarthiúl once in the game, and no other character can hold the card", () => {
    const log = afterDikeResolution(1, COURAGE);
    let state = kept(eriadorStart(1, 2, "Normal", undefined, log), eriador);
    const courage = copies(state, COURAGE)[0]!;
    const host = courage.host ?? "";
    state = { ...state, cards: { ...state.cards, [host]: { ...state.cards[host]!, exhausted: true } } };
    expect(legalIntents(state, eriador).some((intent) => "cardId" in intent && intent.cardId === courage.id)).toBe(true);
    expect(attachmentHostIds(state, 0, COURAGE, eriador)).toEqual([host]);
  });

  // The other boons whose Setup line attaches them to a hero: an ally in play is no host.
  it("attaches The Oath's boons and the gifts of Lórien to a hero only", () => {
    const codes = ["41044", "41045", "41046", "41047", "142015", "142016", "142017", "142018"];
    const table = tableFromLayout("the-oath", { seats: 1, deckOf: ["filler"], play: [{ code: "01013" }], hand: codes }, { extra: ["01013", ...codes] });
    const seat = table.state.seats[0]!;
    expect(seat.play.map((id) => table.ctx.cards.get(table.state.cards[id]!.code)?.type)).toContain("ally");
    const ctx = { effects: EFFECTS, cards: table.ctx.cards };
    for (const code of codes) {
      const hosts = attachmentHostIds(table.state, 0, code, ctx);
      expect(hosts.length, code).toBeGreaterThan(0);
      expect(hosts.filter((id) => !seat.heroes.includes(id)), code).toEqual([]);
    }
  });

  it("10166:B:1 does not tell the player that the boon goes in after the starting hand", () => {
    for (const code of [COURAGE, PENDANT]) expect(choiceWords(2, code)).toMatch(/adds it to their deck, for the rest of the campaign\.$/);
  });

  it("11197:B:1 still shuffles Recurring Nightmare in after the starting hand", () => {
    const choices = recordInstructions(EFFECTS, "11197", "resolution").filter((instruction) => instruction.verb === "ChooseCards");
    expect(choices.map((instruction) => instruction.verb === "ChooseCards" && instruction.afterHand)).toEqual([true, true]);
  });

  it("10193:A:2 restarts an older two-handed deal whose player was not asked for the boon search", async () => {
    const found = fixture("realm-lost");
    const { engine: _engine, ...stored } = found.loadout;
    const scenarioWorld = async (codes: readonly string[]) => loadWorld(catalog, loadCampaign("angmar-awakened"), loadScenario("the-dread-realm"), EFFECTS, codes);
    const codes = [LORE, PENDANT, ...stored.seats.flatMap((seat) => [...seat.heroes, ...seat.deck]), ...logCodes(found.log)];
    const world = await scenarioWorld(codes);
    const pendant: PoolCard = { ...poolCard(world.cards.get(PENDANT)!, PENDANT, null, 1), afterHand: true };
    const lore = poolCard(world.cards.get(LORE)!, LORE, null, 0);
    // The old deal asked player 1 alone, and no one when the Pendant was the only boon.
    for (const [boons, choices] of [[[pendant, lore], ["skip"]], [[pendant, lore], [LORE]], [[pendant], []]] as const) {
      const pool = [...found.log.campaignPool.filter((card) => card.back !== "player"), ...boons];
      const save = { ...fixtureSave("realm-lost", "boons", 0), log: { ...found.log, campaignPool: pool }, loadout: { ...stored, choices: [...choices], pool: { leftOut: [] } } };
      expect(deal(save, world, save.loadout, found.seed).ok, "a new deal asks player 2").toBe(false);
      const restarted = restartSave(save, world, found.seed);
      if (!restarted.ok) throw new Error("the restart was refused");
      expect(restarted.save.loadout?.choices).toEqual([...choices, "skip"]);
      expect(startOfSave(restarted.save, world)!(found.seed).seats).toHaveLength(2);
      expect(restartSave(restarted.save, world, found.seed).ok).toBe(true);
    }
  }, 120_000);

  it("replays a deal made before the boon rules as it was dealt, and marks a new one", async () => {
    const found = fixture("eriador-lost");
    const save = fixtureSave("eriador-lost", "boons", 0);
    const world = await worldFor("eriador-lost");
    // A deal of an older app stored no engine version, also once the fixture's own loadout does.
    const { engine: _engine, ...stored } = found.loadout;
    const old = { ...save, loadout: { ...stored, pool: { leftOut: [] } } };
    expect(afterMulligan(startOfSave(old, world)!(found.seed))).toContain(`${AFTER_HAND}${PENDANT}`);
    // A restart is a new deal, also for a loadout stored before boons could be left out.
    for (const loadout of [old.loadout, stored]) {
      const dealt = deal(save, world, loadout, found.seed);
      if (!dealt.ok) throw new Error("the deal was refused");
      expect(dealt.save.loadout?.engine).toBe(ENGINE_VERSION);
      expect(afterMulligan(startOfSave(dealt.save, world)!(found.seed))).not.toContain(`${AFTER_HAND}${PENDANT}`);
    }
  }, 120_000);
});
