// Rules: rr.printed (data/rules/entries.json). Side B of a two-sided encounter card as a card of its own (side-b.ts).
import { describe, expect, it } from "vitest";

import type { Card } from "../../../catalog/card-facts.ts";
import data from "../../../../data/cards/SNiB.json" with { type: "json" };
import { sideBCode } from "./side-b.ts";
import { isAllyLike, printedFromCard, printedOf } from "../../core/printed.ts";

const card = (code: string) => printedFromCard((data as unknown as Card[]).find((one) => one.code === code)!);

describe("side B cards", () => {
  it("308020:B:1 turned to side B, Tribute to Gaur is the objective ally Wolfsbane Jack", () => {
    const front = card("308020");
    const cards = new Map([["308020", front]]);
    const back = printedOf(cards, sideBCode("308020"));
    expect([back.name, back.type, back.willpower, back.attack, back.defense, back.health]).toEqual(["Wolfsbane Jack", "objective", 3, 4, 2, 5]);
    expect(back.keywords.sentinel).toBe(true);
    expect(isAllyLike(back)).toBe(true);
    expect(isAllyLike(front)).toBe(false);
  });
});
