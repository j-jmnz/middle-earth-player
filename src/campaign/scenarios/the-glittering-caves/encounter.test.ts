// Rules: alep.caves-movement, alep.search-this-cave, rr.first-player, rr.next-player, rr.cannot, rr.in-play-and-out-of-play, rr.surge, rr.reveal, rr.step-3-4 (data/rules/entries.json); ledger lines 304116:A:2, 304127:A:1, 304128:A:1, 304136:A:1, 304142:B:1, 304142:B:3, 304143:B:1
import { describe, expect } from "vitest";

import { atTravel, takeAction } from "../../../../test/harness/caves/travel-kit.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { idOf, revealFromTop, run, send, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import { moveCard } from "../../../rules/core/zones.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { fireForced } from "../../../rules/windows/triggers.ts";

// The moments the single-line rows cannot hold: a question for the first player, a card leaving play, progress from a card, and the order of a search's steps.
const ALL = Array.from({ length: 12 }, (_, at) => String(304130 + at));

describe("a question for the first player", () => {
  lineSpec("304116:A:2", "when players share Helm's cave the first player is asked which of them counts, and no question is asked when one player is at his cave", (effects) => {
    const leaves = (layout: Layout) => {
      const made = tableFromLayout("the-glittering-caves", { stage: "304142", staging: ["304116"], ...layout } as Layout, { effects });
      return settle(fireForced({ ...made.state, window: null }, { trigger: "leftPlay", seat: 0, cardId: idOf(made.state, "304116") } as never, made.ctx, []), made.ctx, []);
    };
    const shared = leaves({ seats: 2, firstPlayer: 1, caves: { at: ["304130", "304130"], helm: "304130" } });
    expect(shared.window?.kind).toBe("choose");
    if (shared.window?.kind !== "choose") return;
    expect(shared.window.seat).toBe(1);
    expect([...shared.window.options].sort()).toEqual(["seat:0", "seat:1"]);
    expect(leaves({ seats: 2, caves: { at: ["304130", "304135"], helm: "304130" } }).window?.kind).not.toBe("choose");
  });

  for (const code of ["304127", "304128"]) {
    lineSpec(`${code}:A:1`, "Helm attacks the highest threat at his cave: with equal threats the first player picks, and a card that was answered by an attack gains no Surge", (effects) => {
      const layout = { stage: "304142", seats: 2, firstPlayer: 1, staging: ["304112"], deck: ["f0"], caves: { at: ["304140", "304140"], helm: "304140" } } as Layout;
      const made = tableFromLayout("the-glittering-caves", layout, { effects });
      const open = revealFromTop(syncConstants(made.state, made.ctx), made.ctx, code, []).state;
      expect(open.window?.kind).toBe("choose");
      if (open.window?.kind !== "choose") return;
      expect(open.window.seat).toBe(1);
      const answered = send({ state: open, steps: [] }, { type: "Choose", optionId: "seat:0" }, made.ctx);
      expect(answered.state.pendingAttack?.seat).toBe(0);
      // The attack was made, so the card gains no Surge: the card under it is dealt to Helm as a shadow card, not revealed to the staging area.
      expect(answered.state.cards[idOf(answered.state, "f0")]?.zone).not.toBe("staging");
    });
  }
});

describe("Dark Pit", () => {
  lineSpec("304136:A:1", "a character at this cave is removed from the game when it leaves play by being discarded or returned to hand, and not when it is elsewhere", (effects) => {
    const leaving = (at: string, to: "discard" | "hand"): string | undefined => {
      const made = tableFromLayout("the-glittering-caves", { stage: "304142", play: ["ally"], caves: { at: [at] } } as Layout, { effects });
      const id = idOf(made.state, "ally");
      return moveCard(made.state, id, { zone: to, seat: 0 }).cards[id]?.zone;
    };
    expect(leaving("304136", "discard")).toBe("removed");
    expect(leaving("304136", "hand")).toBe("removed");
    expect(leaving("304130", "discard")).toBe("discard");
    expect(leaving("304130", "hand")).toBe("hand");
  });
});

describe("progress on the stages", () => {
  for (const [stage, line] of [["304142", "304142:B:1"], ["304143", "304143:B:1"]] as const) {
    lineSpec(line, `progress a player card's effect would place on stage ${stage} is not placed at all, and an encounter card's goes on the caves (the progress of a quest is another step)`, (effects) => {
      const made = tableFromLayout("the-glittering-caves", { stage, caves: { at: ["304130"] } } as Layout, { effects });
      const placed = (sourceId: string | null) => {
        const done = run(made, syncConstants(made.state, made.ctx), { verb: "ProgressQuest", amount: 3 } as never, { sourceId });
        // Stage 2B lets the first player split it among any caves: the question is open, and nothing is on the stage.
        return [done.cards[idOf(done, stage)]?.progress ?? 0, done.cards[idOf(done, "304130")]?.progress ?? 0, done.stack.length];
      };
      expect(placed(idOf(made.state, "dh1"))).toEqual([0, 0, 0]);
      expect(placed(idOf(made.state, stage))).toEqual(stage === "304142" ? [0, 3, 0] : [0, 0, 1]);
    });
  }
});

describe("the advance of stage 1B and the Surge of a clue", () => {
  lineSpec("304142:B:3", "a clue with Surge searched as the last undamaged cave is ruled out: the stage advances before the Surge card is revealed", (effects) => {
    const damage = ALL.filter((code) => code !== "304136" && code !== "304141");
    const at = atTravel({ stage: "304142", setAside: ["304111"], deck: ["f0"], caves: { at: ["304135"], helm: "304141", clues: { "304135": "304127" }, damage } }, effects);
    const done = takeAction(at, "304135", []);
    const kinds = done.steps.map((step) => (step.kind === "advance" || step.kind === "reveal" ? `${step.kind}:${done.state.cards[(step as { cardId?: string }).cardId ?? ""]?.code ?? ""}` : step.kind));
    expect(kinds).toContain("advance:304143");
    expect(kinds.indexOf("advance:304143")).toBeLessThan(kinds.indexOf("reveal:f0"));
  });
});
