// Rules: rr.forced, rr.lasting-effects (data/rules/entries.json); docs/scenarios/alep-standalone-scenarios/the-mirror-of-galadriel.md (The Mirror of Galadriel); ledger line 505054:A:2.
// Lines a card-spec row cannot express (spec.test.ts holds the rest). Fall Back!: "Only 1 copy of Fall Back! can trigger per explored location" is a limit of each location, not of the phase.
import { describe, expect, it } from "vitest";

import { settle } from "../../../rules/engine/machine.ts";
import { fireForced } from "../../../rules/windows/triggers.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { attachBlocked } from "../../../rules/interpret/restrictions.ts";
import { flagged } from "../../../rules/core/state.ts";
import { finish, idOf, idsOf, resolveRecords, run, tableFromLayout } from "../../../../test/harness/scene-kit.ts";

const made = () => tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest", staging: ["505045", "505046", "505054", "505054"], deck: ["505047", "505048", "505049"] });
// The state after the location is explored and the Forced effects that hear it have resolved.
function explore(table: ReturnType<typeof made>, state: ScenarioState, subject: string): ScenarioState {
  const steps: EngineStep[] = [];
  return finish({ state: settle(fireForced({ ...state, window: null }, { trigger: "locationExplored", seat: 0, subject }, table.ctx, steps), table.ctx, steps), steps }, table.ctx).state;
}
const copiesLeft = (state: ScenarioState): number => Object.values(state.cards).filter((card) => card.code === "505054" && card.zone === "staging").length;

describe("Fall Back! (505054:A:2)", () => {
  it("only one copy triggers for a location explored", () => {
    const table = made();
    expect(copiesLeft(explore(table, table.state, idOf(table.state, "505045")))).toBe(1);
  });

  it("two locations explored in one phase are searched for by two copies", () => {
    const table = made();
    const first = explore(table, table.state, idOf(table.state, "505045"));
    const second = explore(table, first, idOf(table.state, "505046"));
    expect(copiesLeft(first)).toBe(1);
    expect(copiesLeft(second)).toBe(0);
  });
});

describe("The One Ring (505044:A:3)", () => {
  it("doubles a number printed in the host hero's records: the a hero with one number to choose from has it chosen", () => {
    const table = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest", heroes: ["506087"], attached: [{ code: "505044", to: "506087" }] });
    const after = run(table, table.state, { verb: "TriggerRingAttached" }, { sourceId: idOf(table.state, "505044") });
    expect(after.mirror?.doubled).toEqual({ [idOf(table.state, "506087")]: 1 });
  });
});

describe("The Boss (506071:B:1)", () => {
  const SUSPECTS = ["50709", "50710", "50711", "50712", "50713"];
  const reveal = (seed: number) => {
    const table = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest", seed, setAside: SUSPECTS });
    return { table, after: resolveRecords(table.state, table.ctx, "506071", "whenRevealed") };
  };

  it("adds one set-aside Suspect, chosen by the seed, and attaches The Boss to it although it cannot have attachments", () => {
    const hosts = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const { after } = reveal(seed);
      const boss = after.state.cards[after.id];
      const host = boss?.host ? after.state.cards[boss.host] : undefined;
      expect(host && SUSPECTS.includes(host.code)).toBe(true);
      hosts.add(host?.code ?? "");
      expect(Object.values(after.state.cards).filter((card) => SUSPECTS.includes(card.code) && card.zone === "staging")).toHaveLength(1);
    }
    expect(hosts.size).toBeGreaterThan(1);
  });

  it("lets other attachments on the Suspect while The Boss is in play, and bars them again when it leaves", () => {
    const { table, after } = reveal(1);
    const host = after.state.cards[after.id]?.host ?? "";
    expect(attachBlocked(after.state, table.ctx, host, "505044")).toBe(false);
    const gone = { ...after.state, cards: { ...after.state.cards, [after.id]: { ...after.state.cards[after.id]!, zone: "removed" as const } } };
    expect(attachBlocked(gone, table.ctx, host, "505044")).toBe(true);
  });
});

describe("Set 2 treacheries of the defense", () => {
  it("506081:A:1 exhausts the ready character with the highest Defense, and it cannot ready", () => {
    const table = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest", play: ["ally"] });
    const after = resolveRecords(table.state, table.ctx, "506081", "whenRevealed");
    const exhausted = Object.values(after.state.cards).filter((card) => card.exhausted);
    expect(exhausted).toHaveLength(1);
    expect(flagged(after.state, exhausted[0]?.id ?? "", "cannotReady")).toBe(true);
  });

  it("506082:A:1 asks for each attachment of the player who controls the most to be discarded or to retreat 1", () => {
    const table = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest", attached: [{ code: "attachment", to: "dh1" }, { code: "attachment", to: "dh1" }] });
    const discarded = resolveRecords(table.state, table.ctx, "506082", "whenRevealed", undefined, () => "discard");
    expect(idsOf(discarded.state, "attachment").filter((id) => discarded.state.cards[id]?.zone === "attached" || discarded.state.cards[id]?.zone === "play")).toHaveLength(0);
    const retreated = resolveRecords(table.state, table.ctx, "506082", "whenRevealed", undefined, () => "retreat");
    expect(idsOf(retreated.state, "attachment").filter((id) => retreated.state.cards[id]?.zone === "attached" || retreated.state.cards[id]?.zone === "play")).toHaveLength(2);
    expect(retreated.state.cards[retreated.state.questStage ?? ""]?.progress).toBe(2);
  });
});
