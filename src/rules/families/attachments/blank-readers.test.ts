// Rules: rr.blank (data/rules/entries.json). A card whose printed text box is blank gives nothing from it to the readers that take its records directly: the Traits and resource icons of an attachment, a hero's own payment rules, a location's Travel cost.
import { describe, expect, it } from "vitest";

import type { PlayerIntent } from "../../core/intents.ts";
import { grantedIcons, hasTrait } from "../../interpret/conditions.ts";
import { idOf, legalIntents, opened, send, tableFromLayout, type Layout, type LayoutTable, type Run } from "../../../../test/harness/scene-kit.ts";
import { sendUnledgered } from "../../../../test/harness/player-table.ts";
import { cannotPay } from "../costs/pay.ts";

const codesOf = (layout: Layout): string[] => [
  ...(layout.heroes ?? []).map((item) => (typeof item === "string" ? item : item.code)),
  ...(layout.hand ?? []).map((item) => (typeof item === "string" ? item : item.code)),
  ...(layout.attached ?? []).map((item) => item.code),
  ...(layout.deckOf ?? []).map((item) => (typeof item === "string" ? item : item.code)),
  ...(layout.deck ?? []),
  ...(typeof layout.active === "object" ? [layout.active.code] : []),
  ...(typeof layout.active === "string" ? [layout.active] : []),
  ...(layout.staging ?? []).map((item) => (typeof item === "string" ? item : item.code)),
];
const table = (layout: Layout): LayoutTable => tableFromLayout("the-hills-of-emyn-muil", layout, { extra: codesOf(layout) });
const playable = (made: LayoutTable, run: Run, code: string): boolean => legalIntents(run.state, made.ctx).some((intent) => intent.type === "PlayCard" && intent.cardId === idOf(run.state, code));

const AMON_LHAW = "02084";
const SONG = "02034";

describe("attachments while Amon Lhaw is the active location (02084:A:2)", () => {
  it("Song of Wisdom gives no Lore icon, and gives it again once Amon Lhaw is not active (ruling 3.021)", () => {
    const layout = { phase: "Planning" as const, hand: ["01060"], heroResources: 3, attached: [{ code: SONG, to: "dh1" }] };
    const blanked = table({ ...layout, active: AMON_LHAW });
    const run = opened(blanked);
    expect(grantedIcons(run.state, blanked.hero, blanked.ctx)).toEqual([]);
    expect(playable(blanked, run, "01060")).toBe(false);
    const staged = table({ ...layout, staging: [AMON_LHAW] });
    expect(grantedIcons(opened(staged).state, staged.hero, staged.ctx)).toEqual(["lore"]);
    expect(playable(staged, opened(staged), "01060")).toBe(true);
  });

  it("Steward of Gondor gives no Gondor Trait", () => {
    const blanked = table({ active: AMON_LHAW, attached: [{ code: "01026", to: "dh1" }] });
    expect(hasTrait(opened(blanked).state, blanked.hero, "Gondor", blanked.ctx)).toBe(false);
    const clear = table({ attached: [{ code: "01026", to: "dh1" }] });
    expect(hasTrait(opened(clear).state, clear.hero, "Gondor", clear.ctx)).toBe(true);
  });

  // Ruling 3.051: the location has left play as an explored location when the Response resolves, so Amon Lhaw's blank no longer holds the Mathom.
  it("lets Ancient Mathom answer the exploring of Amon Lhaw itself (ruling 3.051)", () => {
    const made = table({ phase: "Quest", active: { code: AMON_LHAW, progress: 4 }, attached: [{ code: "02056", to: AMON_LHAW }], deckOf: ["01016", "01016", "01016"], deck: ["01096"] });
    let run = opened(made);
    run = send(run, { type: "Commit", cardIds: [made.hero, made.hero2] }, made.ctx);
    run = send(run, { type: "Pass" }, made.ctx);
    // 02056 is not in this scenario's ledger.
    run = sendUnledgered(run, { type: "Trigger", cardId: idOf(run.state, "02056"), effectId: "02056:response:1" }, made.ctx);
    expect(run.state.victory).toContain(idOf(run.state, AMON_LHAW));
    expect(run.state.seats[0]?.hand).toHaveLength(3);
  });

  // Ruling 2.35: an attachment in play when Amon Lhaw becomes active is not discarded; play restrictions are read as a card enters play only.
  it("discards no attachment already in play when the players travel to it (ruling 2.35)", () => {
    const made = table({ phase: "Travel", staging: [AMON_LHAW], attached: [{ code: SONG, to: "dh1" }] });
    let run = opened(made);
    run = send(run, { type: "Travel", locationId: idOf(run.state, AMON_LHAW) } as PlayerIntent, made.ctx);
    expect(run.state.activeLocation).toBe(idOf(run.state, AMON_LHAW));
    expect(run.state.cards[idOf(run.state, SONG)]?.host).toBe(made.hero);
    expect(grantedIcons(run.state, made.hero, made.ctx)).toEqual([]);
  });
});

// Ruling 3.065: a hero that gains a resource icon belongs to that sphere too.
describe("Song of Wisdom (02034:A:2)", () => {
  it("makes its hero's sphere Lore as well, so Good Meal lowers a Lore event by 2 (ruling 3.065)", () => {
    const made = table({ phase: "Planning", heroes: [{ code: "02025", seat: 0, resources: 1 }], hand: ["01064"], heroResources: 0, attached: [{ code: SONG, to: "02025" }, { code: "04010", to: "02025" }], deckOf: ["01016", "01016", "01016"] });
    let run = opened(made);
    const frodo = idOf(run.state, "02025");
    run = send(run, { type: "Trigger", cardId: idOf(run.state, "04010"), effectId: "04010:action:1" }, made.ctx);
    run = send(run, { type: "PlayCard", cardId: idOf(run.state, "01064"), payments: [{ heroId: frodo, amount: 1 }] } as PlayerIntent, made.ctx);
    expect(run.state.cards[frodo]?.resources).toBe(0);
  });
});

describe("another source of a blank text box", () => {
  it("Thrór's Key on a location: its Travel cost is not asked (132016)", () => {
    const layout = { phase: "Travel" as const, staging: ["01094"] };
    const travel = (made: LayoutTable) => legalIntents(opened(made).state, made.ctx).some((intent) => intent.type === "Travel");
    expect(travel(table(layout))).toBe(false);
    // The Key as its Response leaves it: on the location, whose text box it holds blank.
    expect(travel(table({ ...layout, attached: [{ code: "132016", to: "01094" }], modified: [{ code: "01094", from: "132016", stats: [["blankText", 1]] }] }))).toBe(true);
  });

  it("a blank hero has none of its own payment rules (Na'asiyah, 12109:A:1)", () => {
    const layout: Layout = { heroes: ["12109"], hand: ["01016"] };
    const clear = table(layout);
    expect(cannotPay(opened(clear).state, idOf(clear.state, "12109"), idOf(clear.state, "01016"), clear.ctx)).toBe(true);
    const blanked = table({ ...layout, modified: [{ code: "12109", from: "12109", stats: [["blankText", 1]] }] });
    expect(cannotPay(opened(blanked).state, idOf(blanked.state, "12109"), idOf(blanked.state, "01016"), blanked.ctx)).toBe(false);
  });
});
