import { describe, expect, it } from "vitest";

import { answer, fight, idOf, legalIntents, run, send, zoneOf } from "../../../../../test/harness/scene-kit.ts";
import { tableFromLayout, type Layout } from "../../../../../test/harness/layout.ts";
import { destroyAndAnnounce } from "../../../core/destroy.ts";
import { printedOf } from "../../../core/printed.ts";
import { settle } from "../../../engine/machine.ts";
import { syncConstants } from "../../../interpret/constants.ts";
import { combatDamage } from "../../defense/excess.ts";
import { turnCard } from "../../alep-standalone/mirror/ring.ts";
import { morePayers } from "./market.ts";
import { enemyAttacksFirstPlayer } from "../../grapple/cards.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { PlayerIntent } from "../../../engine/reduce.ts";

// Rules: rr.forced, rr.cannot, rr.cost (data/rules/entries.json); ledger lines 308012:A:3, 308017:A:1, 308020:A:1, 308023:A:1 to B:3.

const TOWN = "Control the Town";
const made = (layout: Layout) => tableFromLayout("strange-news-in-bree", { stage: "308034", ...layout }, { round: 1 });
const town = (table: ReturnType<typeof made>, state = table.state) => state.cards[idOf(state, "308023")]!;

describe("Control the Town", () => {
  it("308023:A:2 flips with Bree Crowd when it holds no progress, and the Wolf-cult side takes 4", () => {
    const table = made({ staging: [{ code: "308023", progress: 2 }, "308022"] });
    const after = run(table, table.state, { verb: "RemoveProgressFrom", amount: 2, named: TOWN });
    expect([town(table, after).face, town(table, after).progress]).toEqual(["B", 4]);
    expect(after.staging.map((id) => after.cards[id]?.code)).toContain("308022~back");
    expect(after.seats[0]?.threat).toBe(28);
  });

  it("308023:B:2 raises threat by 1 when more would be removed than is on the Wolf-cult side", () => {
    const table = made({ staging: [{ code: "308023", progress: 1, upgraded: true }, "308022"] });
    const after = run(table, table.state, { verb: "RemoveProgressFrom", amount: 3, named: TOWN });
    expect([town(table, after).face, town(table, after).progress, after.seats[0]?.threat]).toEqual(["B", 0, 29]);
  });

  it("308023:A:1 never holds more than 10, and 308020:A:1 keeps it from flipping", () => {
    const table = made({ staging: [{ code: "308023", progress: 8 }, "308020"] });
    const full = run(table, table.state, { verb: "PlaceProgressOnNamed", name: TOWN, amount: 9 });
    expect(town(table, full).progress).toBe(10);
    const held = run(table, full, { verb: "BreeFlipTown" }, { sourceId: town(table).id });
    expect([town(table, held).face, town(table, held).progress]).toEqual(["up", 10]);
  });
});

describe("the Scheme quests", () => {
  it("308012:A:3 is defeated by its own verb", () => {
    const table = made({ staging: ["308012"] });
    const after = run(table, table.state, { verb: "BreeDefeatQuest" }, { sourceId: idOf(table.state, "308012") });
    expect(zoneOf(after, "308012")).toBe("victory");
  });

  it("308017:A:1 puts a random hand card under it, still its owner's, and 308017:A:2 discards what is left", () => {
    const table = made({ staging: ["308017"], hand: ["event"] });
    const source = idOf(table.state, "308017");
    const under = run(table, table.state, { verb: "BreeStashRandom" }, { sourceId: source });
    expect([zoneOf(under, "event"), under.cards[idOf(under, "event")]?.owner]).toEqual(["under", 0]);
    const after = run(table, under, { verb: "BreeDiscardStash" }, { sourceId: source });
    expect(zoneOf(after, "event")).toBe("discard");
  });
});

describe("Orc-eyes", () => {
  it("308019:A:2 turns an ally its attack would destroy, and leaves a hero alone", () => {
    const table = made({ staging: ["308019"], play: ["ally"] });
    const state = syncConstants(table.state, table.ctx);
    const [orc, ally, hero] = [idOf(state, "308019"), idOf(state, "ally"), idOf(state, "dh1")];
    const after = combatDamage(state, orc, ally, 99, table.ctx, []);
    expect([after.cards[ally]?.code, after.cards[ally]?.damage, after.seats[0]?.engaged]).toEqual(["ally~turned", 0, [ally]]);
    expect(combatDamage(state, orc, hero, 1, table.ctx, []).cards[hero]?.damage).toBe(1);
  });
});

describe("Orc-eyes and the damage that would destroy", () => {
  const attacked = (made_: ReturnType<typeof made>, ally = "ally") => {
    const state = syncConstants(made_.state, made_.ctx);
    return { state, orc: idOf(state, "308019"), ally: idOf(state, ally) };
  };

  it("leaves an ally that cannot take damage, or that survives", () => {
    const table = made({ staging: ["308019"], play: ["ally"] });
    const { state, orc, ally } = attacked(table);
    const safe = { ...state, modifiers: [...state.modifiers, { instanceId: ally, sourceId: orc, stat: "cannotTakeDamage" as const, amount: 1, until: "endOfRound" as const }] };
    const after = combatDamage(safe, orc, ally, 99, table.ctx, []);
    expect([after.cards[ally]?.code, after.cards[ally]?.damage, after.seats[0]?.engaged]).toEqual(["ally", 0, []]);
    const unhurt = combatDamage(state, orc, ally, 0, table.ctx, []);
    expect([unhurt.cards[ally]?.code, unhurt.modifiers.length]).toEqual(["ally", state.modifiers.length]);
  });

  it("offers Honour Guard its cancel first: the ally it saves stays, one it does not turns", () => {
    const table = tableFromLayout("strange-news-in-bree", { stage: "308034", staging: ["308019"], play: ["ally", "10004"] }, { round: 1, extra: ["10004"] });
    const { state, orc, ally } = attacked(table);
    const printed = table.cards.get("ally")!.health ?? 0;
    const hit = () => settle({ ...combatDamage({ ...state, holdLethal: true }, orc, ally, printed, table.ctx, []), window: null, mode: "stopped" }, table.ctx, []);
    const answered = (pass: boolean) => {
      const offered = { state: hit(), steps: [] };
      expect([offered.state.window?.kind, offered.state.cards[ally]?.code]).toEqual(["response", "ally"]);
      const intent = legalIntents(offered.state, table.ctx).find((one) => (one.type === "Pass") === pass)!;
      return answer(send(offered, intent as PlayerIntent, table.ctx), table.ctx).state;
    };
    const taken = answered(false);
    expect([taken.cards[ally]?.code, taken.cards[ally]?.damage]).toEqual(["ally", printed - 1]);
    const declined = answered(true);
    expect([declined.cards[ally]?.code, declined.seats[0]?.engaged]).toEqual(["ally~turned", [ally]]);
  });

  it("still turns the ally when the Response is passed in a whole attack, before the attack ends", () => {
    const table = tableFromLayout("strange-news-in-bree", { stage: "308034", staging: ["308019"], play: ["ally", "10004"] }, { round: 1, extra: ["10004"] });
    const { state, orc, ally } = attacked(table);
    const steps: EngineStep[] = [];
    const frail = { ...state, cards: { ...state.cards, [ally]: { ...state.cards[ally]!, damage: (table.cards.get("ally")!.health ?? 1) - 1 } } };
    const begun = settle(enemyAttacksFirstPlayer(frail, orc, table.ctx, steps), table.ctx, steps);
    const done = fight(table, { state: begun, steps }, (current) => current.pendingAttack == null, { defender: "ally" }).state;
    expect([done.cards[ally]?.code, done.seats[0]?.engaged]).toEqual(["ally~turned", [ally]]);
  });
});

describe("an objective-ally that left play with turncoat", () => {
  it("308020:B:3 loses the game when Wolfsbane Jack leaves play turned, in a game that can turn him", () => {
    const table = made({ stage: "308036", staging: ["308019", { code: "308020", progress: 7 }] });
    const arrived = run(table, syncConstants(table.state, table.ctx), { verb: "PlaceProgressOnNamed", name: "Tribute to Gaur", amount: 1 });
    const jack = idOf(arrived, "308020~back");
    const turned = turnCard(arrived, jack, table.ctx, []);
    const killed = destroyAndAnnounce(turned, turned.cards[jack]!, printedOf(table.cards, "308020~back"), table.cards, []);
    expect(settle(killed, table.ctx, []).lost).toBeTruthy();
  });
});

describe("Thieves in the Night", () => {
  it("308017:A:2 asks each player for up to 2 of their cards once the quest is defeated", () => {
    const table = made({ staging: ["308017"], hand: ["event"] });
    const under = run(table, table.state, { verb: "BreeStashRandom" }, { sourceId: idOf(table.state, "308017") });
    const asked = run(table, under, { verb: "PlaceProgressOnNamed", name: "Thieves in the Night", amount: 8 });
    expect([zoneOf(asked, "308017"), asked.window?.kind]).toEqual(["victory", "choose"]);
    const done = answer({ state: asked, steps: [] }, table.ctx).state;
    expect(zoneOf(done, "event")).toBe("hand");
  });
});

describe("Tribute to Gaur", () => {
  it("308020:A:3 flips to Wolfsbane Jack instead of being defeated, and 308020:B:2 gives him to the first player", () => {
    const table = made({ stage: "308036", staging: [{ code: "308020", progress: 7 }] });
    const after = run(table, table.state, { verb: "PlaceProgressOnNamed", name: "Tribute to Gaur", amount: 1 });
    const jack = after.cards[idOf(after, "308020~back")]!;
    expect([jack.face, jack.zone, jack.controller]).toEqual(["B", "play", 0]);
    const killed = destroyAndAnnounce(after, jack, printedOf(table.cards, jack.code), table.cards, []);
    expect(settle(killed, table.ctx, []).lost).toBeTruthy();
  });
});

describe("Control the Market", () => {
  it("308013:A:1 finds no payer without a resource", () => {
    const table = made({ hand: ["event"] });
    expect(morePayers(table.state, 0, idOf(table.state, "event"), table.cards)).toEqual([]);
  });
});
