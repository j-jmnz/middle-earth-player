import { describe, expect, it } from "vitest";

import { HERO, HERO2, idOf, legalIntents, opened, run, send, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import { travelCostUnpayable } from "../../interpret/restrictions.ts";
import type { EngineStep } from "../../core/intents.ts";
import { updateCard } from "../../core/state.ts";
import type { ScenarioState } from "../../core/state.ts";
import { grantedTravel } from "../grapple/travel.ts";
import { mountsOf } from "./mounts.ts";
import { isVast, vastResponse } from "./vast.ts";

// Rules: alep.vast, rr.travel, rr.step-3-4 (data/rules/entries.json).
// Vast on the Rohan locations of Children of Eorl, on tables of Ambush at Erelas: Wild Country (300021), Endless Grasslands (300022), Windworn Villages (300023) and Humpbacked Downs (300024) are vast, Old Farmhouse (300031) is not.
// The Mounts are Light-footed Steed (300016, an attachment) and Brightmane (300073, an objective a hero claims). The heroes are Ingold (300001) and Celador (300002); the stand-in heroes of a layout lie exhausted so they pay nothing.
const EXTRA = ["300001", "300002", "300003", "300004", "300016", "300052", "300021", "300022", "300023", "300024", "300031", "300072", "300073"];
const COUNTRY = "300021";
const GRASSLANDS = "300022";
const VILLAGES = "300023";
const FARMHOUSE = "300031";

type Options = { staging?: readonly string[]; active?: string; steed?: boolean; claimed?: readonly string[]; heroes?: readonly string[]; phase: "Travel" | "Quest" };

function table(options: Options) {
  const heroes = options.heroes ?? ["300001", "300002"];
  const made = tableFromLayout(
    "ambush-at-erelas",
    {
      heroes: heroes.map((code) => ({ code, seat: 0 })),
      // An enemy the players may engage holds the round at the Encounter phase once the travel is paid, before the Refresh phase readies what the cost exhausted.
      staging: [...(options.staging ?? []), ...(options.phase === "Travel" ? ["300052"] : [])].map((code) => ({ code })),
      ...(options.active ? { active: options.active } : {}),
      ...(options.steed ? { attached: [{ code: "300016", to: heroes[0] ?? "300001" }] } : {}),
      ...(options.claimed ? { claimed: options.claimed.map((code) => ({ code, by: heroes[0] ?? "300001" })) } : {}),
      phase: options.phase,
    },
    { extra: EXTRA },
  );
  // The stand-ins are no part of the test: they lie exhausted (the quest below commits the heroes by code).
  const state = [HERO, HERO2].reduce((next, code) => updateCard(next, idOf(next, code), { exhausted: true }), made.state);
  return { ...made, state };
}

const progress = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.progress ?? 0;
const heroIds = (state: ScenarioState, codes: readonly string[]): string[] => codes.map((code) => idOf(state, code));

describe("Vast, the Travel cost (alep.vast)", () => {
  it("gives a vast location the Travel cost to exhaust a Mount attachment or a hero, and an ordinary location none", () => {
    const made = table({ staging: [COUNTRY, FARMHOUSE], phase: "Travel" });
    expect(grantedTravel(made.state, idOf(made.state, COUNTRY), made.ctx).map((step) => step.verb)).toEqual(["ForEachPlayer"]);
    expect(grantedTravel(made.state, idOf(made.state, FARMHOUSE), made.ctx)).toEqual([]);
  });

  it("lets a player who holds a Mount attachment choose it instead of a hero, and a claimed Mount objective counts too", () => {
    for (const mount of [{ steed: true }, { claimed: ["300073"] }]) {
      const made = table({ staging: [COUNTRY], phase: "Travel", ...mount });
      const heroes = heroIds(made.state, ["300001", "300002"]);
      const mountId = mountsOf(made.state, 0, made.ctx)[0] ?? "";
      expect(mountsOf(made.state, 0, made.ctx)).toHaveLength(1);
      const asked = send(opened(made), { type: "Travel", locationId: idOf(made.state, COUNTRY) }, made.ctx);
      expect(asked.state.window?.kind).toBe("choose");
      const options = asked.state.window?.kind === "choose" ? asked.state.window.options : [];
      // The two heroes and the Mount are offered, nothing else.
      expect([...options].sort()).toEqual([...heroes, mountId].sort());
      const paid = send(asked, { type: "Choose", optionId: mountId }, made.ctx).state;
      expect(paid.cards[mountId]?.exhausted).toBe(true);
      expect(heroes.every((id) => paid.cards[id]?.exhausted === false)).toBe(true);
      expect(paid.activeLocation).toBe(idOf(made.state, COUNTRY));
    }
  });

  it("lets a player exhaust a hero instead of the Mount", () => {
    const made = table({ staging: [COUNTRY], steed: true, phase: "Travel" });
    const asked = send(opened(made), { type: "Travel", locationId: idOf(made.state, COUNTRY) }, made.ctx);
    const hero = idOf(made.state, "300002");
    const paid = send(asked, { type: "Choose", optionId: hero }, made.ctx).state;
    expect(paid.cards[hero]?.exhausted).toBe(true);
    expect(paid.cards[mountsOf(made.state, 0, made.ctx)[0] ?? ""]?.exhausted).toBe(false);
  });

  it("exhausts the only ready card without asking: the one hero a player with no Mount has", () => {
    const made = table({ staging: [COUNTRY], heroes: ["300001"], phase: "Travel" });
    const next = send(opened(made), { type: "Travel", locationId: idOf(made.state, COUNTRY) }, made.ctx).state;
    expect(next.cards[idOf(next, "300001")]?.exhausted).toBe(true);
    expect(next.activeLocation).toBe(idOf(made.state, COUNTRY));
  });

  it("cannot be traveled to while a player has no ready Mount attachment and no ready hero (rr.travel)", () => {
    const made = table({ staging: [COUNTRY], steed: true, phase: "Travel" });
    const location = idOf(made.state, COUNTRY);
    expect(travelCostUnpayable(made.state, made.ctx, location)).toBe(false);
    const spent = heroIds(made.state, ["300001", "300002"]).reduce((state, id) => updateCard(state, id, { exhausted: true }), made.state);
    // The Mount is still ready, so it pays.
    expect(travelCostUnpayable(spent, made.ctx, location)).toBe(false);
    const all = mountsOf(spent, 0, made.ctx).reduce((state, id) => updateCard(state, id, { exhausted: true }), spent);
    expect(travelCostUnpayable(all, made.ctx, location)).toBe(true);
    // The travel is not offered either.
    expect(legalIntents(all, made.ctx).some((intent) => intent.type === "Travel")).toBe(false);
  });
});

// The players quest with every hero committed: the quest resolves and the Response is offered. `offered` is the options of the first player's Response choice (place or decline); `asked` the vast locations they may pick among, when
// several are in play. The first player places the progress unless `decline` is set, and picks `pick` (the first location by default).
function quest(options: Omit<Options, "phase"> & { nearlyFull?: true }, pick?: string, decline?: true) {
  const heroes = ["300001", "300002", "300003", "300004"];
  const built = table({ heroes, ...options, phase: "Quest" });
  // `nearlyFull`: the active location is one progress short of its quest points, so the quest's progress explores it.
  const active = options.active ? idOf(built.state, options.active) : "";
  const points = options.active ? (built.ctx.cards.get(options.active)?.questPoints ?? 0) : 0;
  const made = options.nearlyFull ? { ...built, state: updateCard(built.state, active, { progress: points - 1 }) } : built;
  let current = send(send(opened(made), { type: "Commit", cardIds: heroIds(made.state, heroes) }, made.ctx), { type: "Pass" }, made.ctx);
  // A Mount objective on a hero that has a Quest Action (Brightmane, 300073:A:4) keeps the action window open: the players pass it too.
  for (let guard = 0; guard < 3 && current.state.window?.kind === "frameAction"; guard += 1) current = send(current, { type: "Pass" }, made.ctx);
  let offered: string[] | null = null;
  let asked: string[] | null = null;
  for (let guard = 0; guard < 4 && current.state.window?.kind === "choose"; guard += 1) {
    const window = current.state.window.options;
    if (window.includes("place")) offered = [...window];
    else asked = [...window];
    const optionId = window.includes("place") ? (decline ? "decline" : "place") : pick ? idOf(made.state, pick) : (window[0] ?? "");
    current = send(current, { type: "Choose", optionId }, made.ctx);
  }
  return { made, state: current.state, asked, offered };
}

describe("Vast, the Response (alep.vast)", () => {
  it("offers the first player to place one more progress on another vast location for each Mount attachment the players control, or to decline, even though the active location was explored", () => {
    const { state, offered } = quest({ active: COUNTRY, staging: [GRASSLANDS], steed: true, nearlyFull: true });
    expect([...(offered ?? [])].sort()).toEqual(["decline", "place"]);
    // Wild Country took its share and was explored; the one Mount puts one progress on Endless Grasslands.
    expect(state.cards[idOf(state, COUNTRY)]?.zone).toBe("encounterDiscard");
    expect(progress(state, GRASSLANDS)).toBe(1);
  });

  it("is optional (rr.triggered-ability): declining places no progress", () => {
    const { state, offered } = quest({ active: COUNTRY, staging: [GRASSLANDS], steed: true }, undefined, true);
    expect([...(offered ?? [])].sort()).toEqual(["decline", "place"]);
    expect(progress(state, GRASSLANDS)).toBe(0);
    expect(state.stack).toHaveLength(0);
  });

  it("is not offered when no vast location is left in play to take the progress", () => {
    const { offered } = quest({ active: COUNTRY, steed: true, nearlyFull: true });
    expect(offered).toBeNull();
  });

  it("counts every Mount attachment, an objective Mount a hero claims as well as an attachment", () => {
    const { state } = quest({ active: COUNTRY, staging: [GRASSLANDS], steed: true, claimed: ["300073"] });
    expect(progress(state, GRASSLANDS)).toBe(2);
  });

  it("asks the first player which vast location takes the progress when several are in play (any vast location, the active one too), and no other location is a choice", () => {
    const { state, asked, made } = quest({ active: COUNTRY, staging: [GRASSLANDS, VILLAGES, FARMHOUSE], steed: true }, VILLAGES);
    expect([...(asked ?? [])].sort()).toEqual([COUNTRY, GRASSLANDS, VILLAGES].map((code) => idOf(made.state, code)).sort());
    expect(progress(state, VILLAGES)).toBe(1);
    expect(progress(state, GRASSLANDS)).toBe(0);
  });

  it("is placed with no Mount attachment in play: none", () => {
    const { state, offered } = quest({ active: COUNTRY, staging: [GRASSLANDS] });
    expect(offered).toBeNull();
    expect(progress(state, GRASSLANDS)).toBe(0);
  });

  it("is not triggered by progress on a location that is not vast", () => {
    const { state, offered } = quest({ active: FARMHOUSE, staging: [GRASSLANDS], steed: true });
    expect(offered).toBeNull();
    expect(progress(state, GRASSLANDS)).toBe(0);
  });

  it("answers only the progress the quest resolution placed (rr.step-3-4), the steps that follow its `quest` step: not progress an effect placed", () => {
    const made = table({ active: COUNTRY, staging: [GRASSLANDS], steed: true, phase: "Quest" });
    const country = idOf(made.state, COUNTRY);
    const placed = { kind: "progress" as const, targetId: country, amount: 3, cause: { rule: "rr.step-3-4" } };
    expect(vastResponse(made.state, made.ctx, [placed])).toBe(made.state);
    const byQuest = [{ kind: "quest" as const, willpower: 5, threat: 2, cause: { rule: "rr.step-3-4" } }, placed];
    expect(vastResponse(made.state, made.ctx, byQuest).stack.length).toBeGreaterThan(made.state.stack.length);
  });

  it("is not set off by progress a card effect places on the active vast location (QuestProgress), with a Mount in play", () => {
    const made = table({ active: COUNTRY, staging: [GRASSLANDS], steed: true, phase: "Quest" });
    const country = idOf(made.state, COUNTRY);
    expect(mountsOf(made.state, 0, made.ctx)).toHaveLength(1);
    const steps: EngineStep[] = [];
    const after = run(made, made.state, { verb: "QuestProgress", amount: 2 }, { seat: 0, sourceId: null, steps });
    // The effect's progress went on the active location with the quest's own cause, and nothing offers the Response.
    expect(steps.some((step) => step.kind === "progress" && step.targetId === country && step.amount > 0)).toBe(true);
    expect(after.cards[country]?.progress).toBeGreaterThan(0);
    expect(after.window?.kind).not.toBe("choose");
    expect(after.stack).toHaveLength(0);
    expect(progress(after, GRASSLANDS)).toBe(0);
  });

  it("stops when the vast location lost its keywords or its text box is blank", () => {
    const made = table({ active: COUNTRY, staging: [GRASSLANDS], steed: true, phase: "Quest" });
    const country = idOf(made.state, COUNTRY);
    const placed = [{ kind: "quest" as const, willpower: 5, threat: 2, cause: { rule: "rr.step-3-4" } }, { kind: "progress" as const, targetId: country, amount: 1, cause: { rule: "rr.step-3-4" } }];
    expect(isVast(made.state, country, made.ctx)).toBe(true);
    const lost = { ...made.state, modifiers: [...made.state.modifiers, { instanceId: country, sourceId: country, stat: "losesKeywords" as const, amount: 1, until: "whileSourceInPlay" as const }] };
    expect(isVast(lost, country, made.ctx)).toBe(false);
    expect(vastResponse(lost, made.ctx, placed)).toBe(lost);
    expect(grantedTravel(lost, country, made.ctx)).toEqual([]);
    const blank = { ...made.state, modifiers: [...made.state.modifiers, { instanceId: country, sourceId: country, stat: "blankText" as const, amount: 1, until: "whileSourceInPlay" as const }] };
    expect(isVast(blank, country, made.ctx)).toBe(false);
    expect(vastResponse(blank, made.ctx, placed)).toBe(blank);
  });
});
