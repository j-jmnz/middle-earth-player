// Rules: rr.cancel, rr.shadow-effects, faq.cancel-encounter-effect, faq.cancel-encounter-card (data/rules/entries.json); ledger line 903409:B:3.
// "No When Revealed or Shadow effect of a treachery card can be canceled": the flag `treacheryUncancelable` bars a Response that cancels such an effect, not one that cancels the whole card.
import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { fightEnemy, idOf, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import { cancelBarred } from "./cancel.ts";

const table = (layout: Layout) => tableFromLayout("the-nin-in-eilph", layout);
const CANCEL: Effect = EFFECTS.find((effect) => effect.id === "01050:response:1")!;
const OTHER: Effect = { id: "x:response:1", cardCode: "x", lines: ["x:A:1"], timing: "response", instructions: [{ verb: "Draw", amount: 1 }] };
const STENCH = "903407";

describe("cancelBarred with treacheryUncancelable", () => {
  it("bars the cancel of a treachery's When Revealed effect while the stage holds the flag, and not that of an enemy", () => {
    const t = table({ stage: "903409", staging: ["f3"], deck: [STENCH] });
    const treachery = { trigger: "whenRevealedPending", seat: 0, cardId: idOf(t.state, STENCH) } as const;
    const enemy = { trigger: "whenRevealedPending", seat: 0, cardId: idOf(t.state, "f3") } as const;
    expect(cancelBarred(t.state, treachery, CANCEL, t.ctx)).toBe(true);
    expect(cancelBarred(t.state, enemy, CANCEL, t.ctx)).toBe(false);
    expect(cancelBarred(t.state, treachery, OTHER, t.ctx)).toBe(false);
  });

  it("bars the cancel of a treachery's Shadow effect, and not the cancel of its reveal as a whole card", () => {
    const fight = fightEnemy((layout: Layout) => table(layout), STENCH, "f3", { stage: "903409" }, { undefended: true });
    const shadow = { trigger: "shadowPending", seat: 0 } as const;
    expect(cancelBarred(fight.during, shadow, CANCEL, fight.ctx)).toBe(true);
    expect(cancelBarred(fight.during, { trigger: "encounterRevealed", seat: 0, cardId: idOf(fight.during, STENCH) }, CANCEL, fight.ctx)).toBe(false);
  });

  it("bars nothing on another stage 3", () => {
    const t = table({ stage: "08098", deck: [STENCH] });
    expect(cancelBarred(t.state, { trigger: "whenRevealedPending", seat: 0, cardId: idOf(t.state, STENCH) }, CANCEL, t.ctx)).toBe(false);
  });
});
