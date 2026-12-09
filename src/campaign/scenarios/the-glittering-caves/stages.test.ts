// Rules: alep.caves-movement, alep.search-this-cave, rr.quest-advancement, rr.forced, rr.destroyed, rr.victory, rr.first-player (data/rules/entries.json); ledger lines 304116:A:2, 304141:A:1, 304142:B:3, 304143:B:3
import { describe, expect } from "vitest";

import { resolve } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { atTravel, takeAction } from "../../../../test/harness/caves/travel-kit.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { idOf, legalIntents, opened, send, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import { updateCard } from "../../../rules/core/state.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { fireForced } from "../../../rules/windows/triggers.ts";

// The stage lines and the Forced lines of two other cards, played with the records of the scenario: the advance when one cave is left, the win when Helm is defeated, Helm's move when Alluring Paths leaves, the discard at the Cave Opening.
const ALL = Array.from({ length: 12 }, (_, at) => String(304130 + at));

describe("stage 1B advances when exactly 1 undamaged cave remains", () => {
  lineSpec("304142:B:3", "a search that leaves exactly 1 cave with no damage token advances to stage 2, and one that leaves 2 does not", (effects) => {
    const stageAfter = (undamaged: readonly string[]): string | undefined => {
      const damage = ALL.filter((code) => !undamaged.includes(code));
      const done = takeAction(atTravel({ stage: "304142", setAside: ["304111"], caves: { at: ["304135"], clues: { "304135": "304119" }, damage } }, effects), "304135", []).state;
      return done.questStage != null ? done.cards[done.questStage]?.code : undefined;
    };
    expect(stageAfter(["304131", "304141"])).toBe("304143");
    expect(stageAfter(["304131", "304140", "304141"])).toBe("304142");
  });
});

describe("stage 2B, defeating Helm Hammerhand", () => {
  lineSpec("304143:B:3", "the players win at once when Helm is defeated by a player attack on his side B: the verdict is set and no window stays open", (effects) => {
    const flipped = playedLayout("the-glittering-caves", { stage: "304143", phase: "PlayerAttacks", staging: ["304112"], setAside: ["304111"], caves: { at: ["304130"] } } as Layout, resolve("304111", "whenRevealed", "304111"), effects);
    const helm = idOf(flipped.run.state, "304112");
    expect(flipped.run.state.cards[helm]?.face).toBe("B");
    const state = { ...updateCard(flipped.run.state, helm, { damage: 8 }), mode: "playerAttacks" as const, window: { kind: "playerAttack" as const } };
    const before = opened(flipped.table, state);
    expect(before.state.stageCleared).toBe(false);
    // Two heroes of Attack 2 against Defense 2 each: 4 less 2 is 2, the last 2 of Helm's 10 health.
    const after = send(before, { type: "DeclareAttackers", enemyId: helm, attackerIds: [idOf(state, "dh1"), idOf(state, "dh2")] }, flipped.table.ctx);
    expect(after.state.stageCleared).toBe(true);
    expect(after.state.lost).toBe(false);
    expect(after.state.window).toBeNull();
    expect(legalIntents(after.state, flipped.table.ctx)).toEqual([]);
  });
});

describe("Alluring Paths and the Cave Opening", () => {
  lineSpec("304116:A:2", "when Alluring Paths leaves play with Helm at a player's cave he moves to the next player's cave, and not when he is at no player's cave", (effects) => {
    const helmAfter = (helm: string): string | undefined => {
      const made = tableFromLayout("the-glittering-caves", { stage: "304142", seats: 2, staging: ["304116"], caves: { at: ["304130", "304135"], helm } } as Layout, { effects });
      const left = fireForced({ ...made.state, window: null }, { trigger: "leftPlay", seat: 0, cardId: idOf(made.state, "304116") } as never, made.ctx, []);
      const done = settle(left, made.ctx, []);
      return done.caves?.helm == null ? undefined : done.cards[done.caves.helm]?.code;
    };
    expect(helmAfter("304130")).toBe("304135");
    expect(helmAfter("304141")).toBe("304141");
  });

  lineSpec("304141:A:1", "after a move to the Cave Opening the player discards an ally or attachment with a printed cost of 2 or more, and keeps the cheaper ones", (effects) => {
    const made = tableFromLayout("the-glittering-caves", { stage: "304142", play: ["01013", "ally", "attachment"], caves: { at: ["304141"] } } as Layout, { effects, extra: ["01013"] });
    const cave = idOf(made.state, "304141");
    const done = settle(fireForced({ ...made.state, window: null }, { trigger: "movedToCave", seat: 0, cardId: cave, subject: cave } as never, made.ctx, []), made.ctx, []);
    expect(done.cards[idOf(done, "01013")]?.zone).toBe("discard");
    expect(done.cards[idOf(done, "ally")]?.zone).toBe("play");
    expect(done.cards[idOf(done, "attachment")]?.zone).toBe("play");
  });
});
