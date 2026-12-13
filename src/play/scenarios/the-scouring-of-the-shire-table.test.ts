// Rules: rr.in-play-and-out-of-play, alep.sharkey-deck, alep.saga-rules-the-scouring-of-the-shire (data/rules/entries.json); ledger lines 500001:A:1, 500001:B:1, 500005:B:1, 500007:A:2, 500027:A:2 (docs/scenarios/alep-standalone-scenarios/the-scouring-of-the-shire.md, Table).
// What the table shows of The Scouring of the Shire's pieces: the Sharkey deck as a second pile, the dial of the tokens on Saruman (and, on the last stage, its cap on the progress), and the pill of The Lockholes that holds a captured ally. The engine decided every number.
import { describe, expect, it } from "vitest";

import { idOf, resolveRecords, tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";

import { slotNumbers } from "../cards/card-effects.ts";
import { dungeonDetail } from "../cards/dungeon-preview.ts";
import { printedOf } from "../../rules/core/printed.ts";
import { updateCard } from "../../rules/core/state.ts";
import { capPreview, scouringDials } from "../readouts/standalone-scenarios/scouring.ts";
import { pileIds, secondPilesOf } from "../store/pile-ids.ts";

const ID = "the-scouring-of-the-shire";
const table = (layout: Layout) => tableFromLayout(ID, layout);
const nameOfIn = (made: ReturnType<typeof table>) => (code: string) => made.cards.get(code)?.name ?? code;

describe("the Sharkey deck", () => {
  it("500001:A:1 is the second pile once the Setup has built it, with its cards", () => {
    const made = table({ stage: "500001", piles: { sharkeyDeck: ["500010", "500011"] } });
    expect(secondPilesOf(made.state)).toEqual(["sharkeyDeck"]);
    expect(pileIds(made.state, "sharkeyDeck", 0)).toHaveLength(2);
  });
});

describe("the dial of the tokens on Saruman", () => {
  it("500001:B:1 counts the tokens on Saruman while he lies set aside", () => {
    const made = table({ stage: "500001", setAside: ["500007"] });
    const saruman = idOf(made.state, "500007");
    const state = updateCard(made.state, saruman, { resources: 2 });
    const [dial] = scouringDials(state, nameOfIn(made));
    expect(dial).toMatchObject({ id: "saruman", value: 2, label: "Saruman", cardId: saruman });
    expect(dial?.note).toContain("lies set aside and holds 2 resource tokens");
  });

  it("500005:B:1 counts the progress on the last stage against the tokens on Saruman and warns at the cap", () => {
    const made = table({ stage: "500005", staging: ["500007"] });
    const saruman = idOf(made.state, "500007");
    const stage = idOf(made.state, "500005");
    const state = updateCard(updateCard(made.state, saruman, { resources: 3 }), stage, { progress: 3 });
    const [dial] = scouringDials(state, nameOfIn(made));
    expect(dial).toMatchObject({ id: "cap", value: 3, limit: 3, extra: [stage], warn: { level: "near" } });
    expect(capPreview(state, stage)).toContain("holds 3 of the 3 tokens on Saruman");
    const [open] = scouringDials(updateCard(state, stage, { progress: 1 }), nameOfIn(made));
    expect(open?.warn).toBeUndefined();
  });

  it("has no dial in another scenario or with Saruman out of the game", () => {
    expect(scouringDials(table({ stage: "500001" }).state, () => "")).toEqual([]);
    const other = tableFromLayout("the-old-forest", { staging: ["f0"] });
    expect(scouringDials(other.state, () => "")).toEqual([]);
  });
});

describe("the ally captured under The Lockholes", () => {
  it("500027:A:2 puts a pill on The Lockholes that names the owner, and the ally's preview says it lies under it", () => {
    const made = table({ staging: ["500027"], play: ["ally"] });
    const host = idOf(made.state, "500027");
    expect(slotNumbers(made.state, made.ctx, host).under).toBeNull();
    const held = resolveRecords(made.state, made.ctx, "500027", "whenRevealed", host).state;
    expect(slotNumbers(held, made.ctx, host).under).toMatchObject({ text: "1 captured", loses: false, speech: "1 ally captured underneath: ally, your ally" });
    const ally = Object.values(held.cards).find((card) => card.code === "ally")!;
    const name = (id: string) => printedOf(made.ctx.cards, held.cards[id]?.code ?? "").name;
    expect(dungeonDetail(held, made.ctx, host, name)).toContain("ally, your ally lies facedown under The Lockholes, out of play");
    expect(ally.zone).toBe("captured");
  });
});
