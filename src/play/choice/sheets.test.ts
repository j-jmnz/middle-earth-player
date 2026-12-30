import { beforeAll, describe, expect, it } from "vitest";

import { expectOk } from "../../rules/core/test-fixture.ts";
import { legalIntents, reduce, startScenario, type PlayerIntent, type ReduceContext, type ScenarioState } from "../../rules/engine/reduce.ts";
import { nextIntent } from "../../../test/harness/auto-player.ts";
import { RING_BEARER, starterStart, starterWorld, STARTER_SEEDS } from "../../../test/scenarios/a-shadow-of-the-past/game.ts";
import { intentsOf } from "../../../test/harness/sheet-intents.ts";
import { fund, starterBase } from "../../../test/scenarios/a-shadow-of-the-past/starter-scene.ts";
import { loadPrinted } from "../../../test/harness/catalog.ts";
import { buildTable, idsOf } from "../../../test/harness/scene.ts";
import { updateCard } from "../../rules/core/state.ts";

import { railFor, STEP_WORDS } from "../phases/rail.ts";
import { firstShares, playRequest, sharesReady, tapShare } from "./pay.ts";
import { dropTargets } from "../store/selection.ts";
import { actionsSheet, commitSheet, distributeIntent, paySheet } from "./bar-sheets.ts";
import type { SheetNames } from "./sheet-types.ts";
import { isStepWindow, sheetFor } from "./sheets.ts";
import { whyNotPlayable } from "./playable/why.ts";

// Rules: rr.framework-steps, mec109.hide-tests, rr.step-6-4-3 (data/rules/entries.json). Every choice a sheet offers is an
// intent the reducer accepts, in every window two starter decks meet in whole games of A Shadow of the Past; the rail names
// the engine's step and never another one.
let ctx: ReduceContext;
const names: SheetNames = { card: (id) => id, line: () => null };

function accepted(state: ScenarioState, intent: PlayerIntent): boolean {
  return reduce(state, intent, ctx).ok;
}

beforeAll(async () => {
  ctx = (await starterWorld("wisdom-and-wizardry")).ctx;
});

describe("choice sheets", () => {
  it("offer only intents the reducer accepts, in every window of whole games", () => {
    const seen = new Set<string>();
    for (const seed of STARTER_SEEDS) {
      let state = startScenario(starterStart("wisdom-and-wizardry", seed), ctx);
      for (let turn = 0; turn < 600 && !state.lost && !state.stageCleared; turn += 1) {
        const legal = legalIntents(state, ctx);
        const sheet = sheetFor(state, ctx, legal, names);
        if (sheet) {
          seen.add(sheet.kind === "outcome" ? sheet.result : `${state.window?.kind}:${sheet.kind}`);
          for (const intent of intentsOf(state, sheet)) expect(accepted(state, intent), `${state.window?.kind} ${JSON.stringify(intent)}`).toBe(true);
        } else {
          // An action window answered from the bar: an ordinary one, or one between two framework steps.
          expect(state.window?.kind === "pass" || isStepWindow(state), state.window?.kind).toBe(true);
          if (state.mode === "questCommit" && legal.some((intent) => intent.type === "Commit")) {
            for (const intent of intentsOf(state, commitSheet(state, ctx, names))) expect(accepted(state, intent)).toBe(true);
          }
          for (const intent of intentsOf(state, actionsSheet(state, ctx, legal, names))) expect(accepted(state, intent)).toBe(true);
        }
        state = expectOk(reduce(state, nextIntent(state, ctx, { scout: "01002", prefer: "141035", protect: RING_BEARER, play: true, act: true }), ctx)).state;
      }
      const end = sheetFor(state, ctx, legalIntents(state, ctx), names);
      expect(end?.kind).toBe("outcome");
      if (end?.kind === "outcome") seen.add(end.result);
    }
    // The windows these games reach: the opening hand, the Hide test, an attack, travel and the loss.
    for (const key of ["mulligan:pick", "hideCommit:multi", "defense:pick", "travel:pick", "lost"]) expect(seen, key).toContain(key);
  });

  it("the mulligan sheet keeps or redraws once", () => {
    const state = startScenario(starterStart("wisdom-and-wizardry", 1), ctx);
    const sheet = sheetFor(state, ctx, legalIntents(state, ctx), names);
    expect(sheet?.kind).toBe("pick");
    if (sheet?.kind !== "pick") return;
    expect(sheet.primary?.intent).toEqual({ type: "Keep" });
    expect(sheet.alternative && "intent" in sheet.alternative ? sheet.alternative.intent : null).toEqual({ type: "Mulligan" });
  });
});

describe("phase rail", () => {
  it("names the engine's step and its neighbours, Defeat after a loss", () => {
    let state = startScenario(starterStart("wisdom-and-wizardry", 2), ctx);
    expect(railFor(state).current).toBe("Mulligan");
    state = expectOk(reduce(state, { type: "Keep" }, ctx)).state;
    for (let turn = 0; turn < 600 && !state.lost; turn += 1) {
      const rail = railFor(state);
      expect(rail.current).toBe(STEP_WORDS[state.mode]);
      expect(rail.previous).not.toBe("");
      expect(rail.next).not.toBe("");
      state = expectOk(reduce(state, nextIntent(state, ctx, { scout: "01002", prefer: "141035", protect: RING_BEARER }), ctx)).state;
    }
    expect(state.lost).toBe(true);
    expect(railFor(state).current).toBe("Defeat");
    expect(railFor({ ...state, lost: false, stageCleared: true }).current).toBe("Victory");
  });
});

describe("pay sheet", () => {
  it("the first guess pays the printed cost from pools that may pay it, and the reducer accepts it", () => {
    let state = expectOk(reduce(startScenario(starterStart("wisdom-and-wizardry", 1), ctx), { type: "Keep" }, ctx)).state;
    let checked = 0;
    for (let turn = 0; turn < 600 && !state.lost && checked < 3; turn += 1) {
      const legal = legalIntents(state, ctx);
      if (state.mode === "planning") {
        for (const intent of legal) {
          if (intent.type !== "PlayCard") continue;
          const request = playRequest(state, ctx, intent.cardId);
          if (!request || !request.exact) continue;
          const shares = firstShares(request);
          if (!sharesReady(shares, request.total, request.exact)) continue;
          // An attachment with no legal host is listed but has nowhere to drop: the table offers no drop for it.
          const targets = dropTargets(state, ctx, legal, intent.cardId);
          if (targets.length === 0) continue;
          const host = targets.find((target) => target.kind === "card");
          const sheet = paySheet(state, names, request, { kind: "play", cardId: intent.cardId, hostId: host?.kind === "card" ? host.cardId : null });
          expect(accepted(state, distributeIntent(sheet, shares))).toBe(true);
          checked += 1;
        }
      }
      state = expectOk(reduce(state, nextIntent(state, ctx, { scout: "01002", prefer: "141035", protect: RING_BEARER }), ctx)).state;
    }
    expect(checked).toBeGreaterThan(0);
  });

  it("guesses a payment from 3 different heroes when the card must be paid that way (Thicket of Spears, 01036:A:1)", async () => {
    const starter = await starterBase();
    const cards = new Map([...starter.cards, ...(await loadPrinted(["01004", "01005", "01006", "01036"]))]);
    const tab = buildTable({ ...starter, cards }, { ring: "none", start: "planning", heroes: ["01004", "01005", "01006"].map((code) => ({ code, seat: 0 })), hand: [{ code: "01036", seat: 0 }] });
    const state = fund(tab.state, 0, 6);
    const thicket = idsOf(tab, "01036");
    const request = playRequest(state, tab.ctx, thicket);
    expect(request?.distinct?.min).toBe(3);
    const shares = request ? firstShares(request) : [];
    expect(shares.map((share) => share.amount)).toEqual([1, 1, 1]);
    const sheet = request ? paySheet(state, names, request, { kind: "play", cardId: thicket, hostId: null }) : null;
    expect(sheet?.note).toContain("Pay from 3 different heroes.");
    expect(sheet ? reduce(state, distributeIntent(sheet, shares), tab.ctx).ok : false).toBe(true);
    // With only two heroes holding resources it does not glow, and the preview says why.
    const [gimli, legolas, thalin] = ["01004", "01005", "01006"].map((code) => idsOf(tab, code));
    const short = updateCard(updateCard(updateCard(state, gimli ?? "", { resources: 2 }), thalin ?? "", { resources: 1 }), legolas ?? "", { resources: 0 });
    expect(legalIntents(short, tab.ctx).some((intent) => intent.type === "PlayCard" && intent.cardId === thicket)).toBe(false);
    expect(whyNotPlayable(short, tab.ctx, thicket, (id) => id)).toBe("It is paid from 3 different heroes. 2 of yours can pay.");
    // Without the restriction, the guess fills the first pool first.
    expect(firstShares({ total: 3, exact: true, pools: [{ heroId: "a", max: 3 }, { heroId: "b", max: 1 }] })).toEqual([{ id: "a", amount: 3 }]);
  });

  it("a tap adds one up to the pool and the total, then clears", () => {
    expect(tapShare([], "a", 2, 3)).toEqual([{ id: "a", amount: 1 }]);
    expect(tapShare([{ id: "a", amount: 2 }], "a", 2, 3)).toEqual([]);
    expect(tapShare([{ id: "a", amount: 2 }, { id: "b", amount: 1 }], "b", 2, 3)).toEqual([{ id: "a", amount: 2 }]);
    expect(sharesReady([{ id: "a", amount: 2 }], 3, true)).toBe(false);
    expect(sharesReady([{ id: "a", amount: 2 }], 3, false)).toBe(true);
  });
});
