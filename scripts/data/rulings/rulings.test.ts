// The designer rulings lookup: the page parser, the card resolver, and the committed index data/rulings/index.json
// (scripts/data/sources/rulings.ts writes it; scripts/data/rulings/store.ts reads it).
import { describe, expect, it } from "vitest";

import { loadCards } from "../load-cards.ts";
import { parseRulings, refsIn } from "./parse.ts";
import { plainName, resolveItems, type RulingCard } from "./resolve.ts";
import { loadRulingsIndex, rulingLines, rulingsByCard } from "./store.ts";

// The page's layout, cut to two sections: a mark in bold opens an item, and a heading or the next mark ends it.
const PAGE = `
<style>.x { content: "(9.99) not an item"; }</style>
<h2 class="wp-block-heading">Rules clarifications</h2>
<p class="wp-block-paragraph"><strong>(1.50) </strong>&#8220;Considered to be engaged&#8221;<br>Feint [CORE 34] can choose Durin&#8217;s Bane [D 150].</p>
<h2 class="wp-block-heading">Designer answers</h2>
<p class="wp-block-paragraph"><strong>(3.296) </strong>01 March 2019 &#8211; Source #2</p>
<p class="wp-block-paragraph"><strong>Q:</strong> When using Dwarf Pipe [TH 7/DoD 30], see item (1.50) too.</p>
<p class="wp-block-paragraph"><strong>(C.G.) A:</strong> <em>Immediately after you discard an individual card.</em></p>
<p class="wp-block-paragraph"><strong>(3.372) </strong>05 May 2022 &#8211; Source #4</p>
<ol class="wp-block-list"><li>Lingering Venom [CORE 137]: is this correct?</li><li>What happens to Mendor&#8217;s [CORE 135]?</li></ol>
<p class="wp-block-paragraph"><strong>(C.G.) A:</strong><em> I believe you are correct.</em></p>
<h2 class="wp-block-heading">Sources</h2>
<p>Source #2: a forum thread.</p>
`;

const card = (code: string, name: string, ...printings: [string, number][]): RulingCard => ({ code, name, printings: printings.map(([pack, number]) => ({ pack, number })) });
const CARDS = [
  card("01034", "Feint", ["Core", 34], ["RevCore", 34]),
  card("01137", "Lingering Venom", ["RevCore", 137]),
  card("01135", "Mendor", ["RevCore", 135]),
  card("04150", "Durin's Bane", ["SaF", 150]),
  card("17007", "Dwarf Pipe", ["M", 7], ["DoD", 30]),
  // A reprint that shares the number 135 with Mendor in another pack.
  card("90001", "Stand-in", ["Starter", 135]),
];

describe("the rulings page parser", () => {
  const items = parseRulings(PAGE);

  it("reads each numbered item with its date and source, ended by the next mark or heading", () => {
    expect(items.map((item) => [item.id, item.date, item.source])).toEqual([["1.50", null, null], ["3.296", "2019-03-01", 2], ["3.372", "2022-05-05", 4]]);
    expect(items[0]?.text).toBe("“Considered to be engaged”\nFeint [CORE 34] can choose Durin’s Bane [D 150].");
    // The whole answer is kept, and neither the next section nor a style rule is part of an item.
    expect(items[2]?.text).toBe("05 May 2022 – Source #4\n- Lingering Venom [CORE 137]: is this correct?\n- What happens to Mendor’s [CORE 135]?\n(C.G.) A: I believe you are correct.");
    expect(items.some((item) => item.id === "9.99")).toBe(false);
  });

  it("does not open an item at a number another item only mentions", () => {
    expect(items.filter((item) => item.id === "1.50")).toHaveLength(1);
    expect(items[1]?.text).toContain("see item (1.50) too");
  });

  it("reads the first day of a date range", () => {
    const ranged = parseRulings(`<p><strong>(3.030) </strong>28 to 29 August 2012 &#8211; Source #1</p><p><strong>(3.190) </strong>10-11 August 2015 &#8211; Source #3</p><p><strong>(3.355) </strong>12 May April 2020 &#8211; Source #5</p>`);
    expect(ranged.map((item) => [item.date, item.source])).toEqual([["2012-08-28", 1], ["2015-08-10", 3], ["2020-04-12", 5]]);
  });

  it("pins each item by the sha256 of its text", () => {
    expect(new Set(items.map((item) => item.sha256)).size).toBe(3);
    expect(parseRulings(PAGE.replace("I believe you are correct", "No"))[2]?.sha256).not.toBe(items[2]?.sha256);
  });

  it("reads the card references with each set and number", () => {
    expect(refsIn(items[1]?.text ?? "").map((ref) => ref.parts)).toEqual([[{ set: "TH", number: 7 }, { set: "DoD", number: 30 }]]);
  });
});

describe("the rulings card resolver", () => {
  it("spells a title as the page and the card data both do", () => {
    expect(plainName("Thrór’s Map")).toBe(plainName("Thror's Map"));
  });

  it("places a card by its title and number, and a bent title by the packs its abbreviation names", () => {
    // Two more items teach that CORE names RevCore, so "Mendor's [CORE 135]" is Mendor and not the reprint numbered 135.
    const taught = `${PAGE}<p><strong>(3.900) </strong>Feint [CORE 34] and Lingering Venom [CORE 137].</p>`;
    const resolved = resolveItems(parseRulings(taught), CARDS);
    expect(resolved.get("1.50")).toEqual({ cards: ["01034", "04150"], unresolved: [] });
    expect(resolved.get("3.296")).toEqual({ cards: ["17007"], unresolved: [] });
    expect(resolved.get("3.372")).toEqual({ cards: ["01135", "01137"], unresolved: [] });
  });

  it("takes the card of the pack its abbreviation names when several cards share the title and the number", () => {
    const cards = [...CARDS, card("09001", "Aragorn", ["TLR", 1]), card("01001", "Aragorn", ["Core", 1], ["RevCore", 1]), card("09002", "Halbarad", ["TLR", 2])];
    // Feint and Lingering Venom teach that CORE names Core and RevCore, Halbarad that TLR names TLR.
    const page = `<p><strong>(3.910) </strong>Feint [CORE 34], Lingering Venom [CORE 137], Halbarad [TLR 2] and Aragorn [CORE 1].</p><p><strong>(3.911) </strong>Tactics Aragorn [TLR 1].</p>`;
    const resolved = resolveItems(parseRulings(page), cards);
    expect(resolved.get("3.910")?.cards).toEqual(["01001", "01034", "01137", "09002"]);
    expect(resolved.get("3.911")?.cards).toEqual(["09001"]);
  });

  it("takes the titled card when the page prints a number of another card", () => {
    // The page's "CORE 135" is Mendor's number: the title before the bracket decides.
    const page = `${PAGE}<p><strong>(3.912) </strong>Does Feint [CORE 135] work? And Rider of the Mendor's [CORE 34]?</p>`;
    expect(resolveItems(parseRulings(page), CARDS).get("3.912")).toEqual({ cards: ["01034", "01135"], unresolved: [] });
  });

  it("links no card on a number alone", () => {
    // "Hasty Council" is no card here, and the card numbered 34 in the pack shares no word with it.
    const page = `${PAGE}<p><strong>(3.913) </strong>The quest card Hasty Council [CORE 34].</p>`;
    expect(resolveItems(parseRulings(page), CARDS).get("3.913")).toEqual({ cards: [], unresolved: ["CORE 34"] });
  });

  it("keeps a reference it cannot place", () => {
    const resolved = resolveItems(parseRulings(`<p><strong>(3.901) </strong>Some unknown thing [XYZ 9].</p>`), CARDS);
    expect(resolved.get("3.901")).toEqual({ cards: [], unresolved: ["XYZ 9"] });
  });
});

describe("data/rulings/index.json", () => {
  const index = loadRulingsIndex();
  const codes = new Set(loadCards().map((each) => each.code));

  it("names only cards of data/cards, and each item once", () => {
    expect(index.items.length).toBeGreaterThan(400);
    expect(new Set(index.items.map((item) => item.id)).size).toBe(index.items.length);
    expect(index.items.flatMap((item) => item.cards).filter((code) => !codes.has(code))).toEqual([]);
  });

  it("finds the rulings of a card", () => {
    const byCard = rulingsByCard(index.items.map((item) => ({ ...item, text: null })));
    expect(byCard.get("01137")?.map((item) => item.id)).toContain("3.372");
    expect(byCard.get("17007")?.map((item) => item.id)).toContain("3.296");
  });

  it("prints an item whole, or says how to get its text", () => {
    const item = { id: "3.372", date: "2022-05-05", source: 4, sha256: "", cards: ["01137"], unresolved: [] };
    expect(rulingLines([{ ...item, text: "Q: one\nA: two" }]).slice(1)).toEqual(["  item 3.372 (2022-05-05) [unread]", "    Q: one", "    A: two"]);
    expect(rulingLines([{ ...item, text: "Q", reading: { id: "3.372", sha256: "", status: "agrees", test: "a.test.ts" } }])[1]).toBe("  item 3.372 (2022-05-05) [agrees: a.test.ts]");
    expect(rulingLines([{ ...item, text: "Q", reading: { id: "3.372", sha256: "", status: "not-applicable", reason: "a later item replaced it" } }])[1]).toBe("  item 3.372 (2022-05-05) [not applicable: a later item replaced it]");
    expect(rulingLines([{ ...item, text: null }])[1]).toContain("pnpm data sync rulings");
    expect(rulingLines([])).toEqual([]);
  });
});
