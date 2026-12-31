// Rules: rr.blank, rr.attachment-cards, alep.faq-305145 (data/rules/entries.json). More readers of a card's records, each with the card's text box blank, and an attachment that would enter play blank (ruling 3.021).
import { describe, expect, it } from "vitest";

import { grantedIcons } from "../../interpret/conditions.ts";
import { spheresOf } from "../costs/pay.ts";
import { printedOf } from "../../core/printed.ts";
import { updateCard } from "../../core/state.ts";
import { reduce } from "../../engine/reduce.ts";
import { playPlaces, putAttachmentIntoPlay } from "./play.ts";
import { spawn } from "../../core/zones.ts";
import { attachmentHostIds } from "../../player/attach.ts";
import { deckTopFaceUp } from "../../player/deck-play.ts";
import { hindersInCombat } from "../ring-maker/hinder.ts";
import { captorSeat } from "../ring-maker/captor.ts";
import { defeatingRecords } from "../sidequests/defeating.ts";
import { idOf, legalIntents, opened, tableFromLayout, type Layout, type LayoutTable } from "../../../../test/harness/scene-kit.ts";

const codesIn = (layout: Layout): string[] =>
  [layout.heroes, layout.hand, layout.attached, layout.engaged, layout.staging, layout.deckOf, layout.deck, layout.setAside, layout.active ? [layout.active] : []].flatMap((list) =>
    (list ?? []).map((item) => (typeof item === "string" ? item : item.code)),
  );
const table = (layout: Layout, more: readonly string[] = []): LayoutTable => tableFromLayout("the-hills-of-emyn-muil", layout, { extra: [...codesIn(layout), ...more] });
// A blank text box from another card of the table, as a record's `blankText` leaves it.
const blank = (code: string): Layout["modified"] => [{ code, from: code, stats: [["blankText", 1]] }];

const AMON_LHAW = "02084";
const MATHOM = "02056";
const canPlay = (made: LayoutTable, code: string): boolean => {
  const run = opened(made);
  return legalIntents(run.state, made.ctx).some((intent) => intent.type === "PlayCard" && intent.cardId === idOf(run.state, code));
};

describe("an attachment that would enter play blank has lost its Attach to line", () => {
  const layout: Layout = { phase: "Planning", hand: [MATHOM], heroResources: 3 };
  const hosts = (made: LayoutTable): string[] => attachmentHostIds(made.state, 0, MATHOM, made.ctx);
  // Éowyn's Spirit icon pays for the Mathom, so only the blank stops the play.
  const spirit: Layout = { ...layout, heroes: [{ code: "01007", seat: 0, resources: 3 }] };

  it("Ancient Mathom cannot be played on the active Amon Lhaw, nor on anything else (ruling 3.021)", () => {
    const staged = table({ ...spirit, staging: [AMON_LHAW] });
    const run = opened(staged);
    const play = { type: "PlayCard" as const, cardId: idOf(run.state, MATHOM), payments: [{ heroId: idOf(run.state, "01007"), amount: 1 }], hostId: idOf(run.state, AMON_LHAW) };
    expect(canPlay(staged, MATHOM)).toBe(true);
    expect(reduce(run.state, play, staged.ctx).ok).toBe(true);

    const active = table({ ...spirit, active: AMON_LHAW });
    const blocked = opened(active);
    const refused = { type: "PlayCard" as const, cardId: idOf(blocked.state, MATHOM), payments: [{ heroId: idOf(blocked.state, "01007"), amount: 1 }], hostId: idOf(blocked.state, AMON_LHAW) };
    expect(reduce(blocked.state, refused, active.ctx).ok).toBe(false);
    expect(hosts(active)).toEqual([]);
  });

  // The King's Return finds Orcrist (19058): with no Attach to line it is not put into play, so no guard is searched for and it stays in the deck.
  it("starts no guard search for a Guarded attachment that would enter play blank", () => {
    const put = (active?: string) => {
      const made = table({ phase: "Planning", deckOf: ["19058"], deck: ["01096"], ...(active ? { active } : {}) });
      const id = idOf(made.state, "19058");
      return { before: made.state, after: putAttachmentIntoPlay(made.state, { verb: "PutIntoPlay", card: "picked", who: "owner" }, id, { seat: 0, sourceId: null }, made.ctx, []), id };
    };
    expect(put().after.cards[put().id]?.zone).toBe("setAside");
    for (const location of [AMON_LHAW, "12103", "907104"]) {
      const blanked = put(location);
      expect(blanked.after, location).toBe(blanked.before);
    }
  });

  // Guarded, it entered play (wor.guarded-x): attaching it once its guard is gone is a move (ruling 2.35).
  it("still attaches a Guarded attachment whose guard leaves play", () => {
    const made = table({ phase: "Planning", active: AMON_LHAW, setAside: ["19058"] });
    const id = idOf(made.state, "19058");
    const freed = updateCard(made.state, id, { controller: 0, owner: 0, face: "up" });
    const placed = putAttachmentIntoPlay(freed, { verb: "PutIntoPlay", card: "self", unguarded: true }, id, { seat: 0, sourceId: id }, made.ctx, []);
    expect(placed.cards[id]?.zone).not.toBe("discard");
    expect(placed.cards[id]?.host ?? placed.window?.kind).toBeTruthy();
    expect(playPlaces(freed, 0, "19058", made.ctx, { guarded: false, moving: true })).toContain(made.hero);
  });

  it("Sunken Temple and Wooded Glade do the same while active", () => {
    for (const location of ["12103", "907104"]) {
      expect(hosts(table({ ...layout, active: location })), location).toEqual([]);
    }
  });

  it("Dark Dense Cobwebs blanks only attachments in play, so one is still played from the hand (503053:A:2)", () => {
    const made = table({ ...layout, hand: ["01026"], staging: ["503053"], stage: undefined });
    expect(attachmentHostIds(made.state, 0, "01026", made.ctx).length).toBeGreaterThan(0);
  });

  it("an attachment already in play may still move to another host (ruling 2.35)", () => {
    const made = table({ active: AMON_LHAW, attached: [{ code: "01026", to: "dh1" }] });
    expect(attachmentHostIds(made.state, 0, "01026", made.ctx, { byEffect: true, moving: true })).toContain(made.hero2);
  });
});

describe("Thorongil with a blank text box lends nothing (22146:A:2)", () => {
  const lending = (active?: string): LayoutTable => {
    const made = table({ heroes: [{ code: "04101", seat: 0, resources: 1 }], attached: [{ code: "22146", to: "04101" }], phase: "Planning", ...(active ? { active } : {}) }, ["01011"]);
    const other = spawn(made.state, "01011", { zone: "removed" });
    return { ...made, state: updateCard(other.state, idOf(other.state, "22146"), { lends: other.id }) };
  };
  const offered = (made: LayoutTable): boolean => {
    const run = opened(made);
    return legalIntents(run.state, made.ctx).some((intent) => intent.type === "Trigger" && intent.effectId === "01011:action:1");
  };

  it("offers the lent hero's Action, and no longer while Amon Lhaw is active", () => {
    const hurt = (made: LayoutTable): LayoutTable => ({ ...made, state: updateCard(made.state, made.hero, { damage: 1 }) });
    expect(offered(hurt(lending()))).toBe(true);
    expect(offered(hurt(lending(AMON_LHAW)))).toBe(false);
  });
});

describe("a blank Osbera keeps her printed sphere (alep.faq-305145)", () => {
  it("is still tactics on side B with a blank text box", () => {
    const made = table({ heroes: [{ code: "305145", seat: 0 }], modified: blank("305145") });
    const id = idOf(made.state, "305145");
    const state = updateCard(made.state, id, { face: "B" });
    expect(spheresOf(state, id, printedOf(made.ctx.cards, "305145").sphere, made.ctx)).toContain("tactics");
    expect(grantedIcons(state, id, made.ctx)).toEqual([]);
  });
});

describe("other readers of a card's records", () => {
  it("Secluded Cave: a blank side quest has no 'when defeated' record (Isolated, 904210)", () => {
    const made = table({ staging: ["904210"] });
    const id = idOf(made.state, "904210");
    expect(defeatingRecords(made.state, id, made.ctx)).toHaveLength(1);
    const blanked = table({ staging: ["904210"], active: "10068" });
    expect(defeatingRecords(blanked.state, idOf(blanked.state, "904210"), blanked.ctx)).toEqual([]);
  });

  it("a blank Dark-Hearted Huorn does not Hinder (07033)", () => {
    const made = table({ engaged: ["07033"] });
    expect(hindersInCombat(made.state, made.ctx, idOf(made.state, "07033"))).toBe(true);
    const blanked = table({ engaged: ["07033"], modified: blank("07033") });
    expect(hindersInCombat(blanked.state, blanked.ctx, idOf(blanked.state, "07033"))).toBe(false);
  });

  it("a blank Mugash's Guard looks for no captive (07025:A:1)", () => {
    const layout: Layout = { staging: ["07025"], attached: [{ code: "07024", to: "dh1", encounter: true }] };
    const made = table(layout);
    expect(captorSeat(made.state, made.ctx, idOf(made.state, "07025"))).toBe(0);
    const blanked = table({ ...layout, modified: blank("07025") });
    expect(captorSeat(blanked.state, blanked.ctx, idOf(blanked.state, "07025"))).toBeNull();
  });

  it("a blank Gandalf shows no top card (142002:A:1)", () => {
    const layout: Layout = { heroes: [{ code: "142002", seat: 0 }], deckOf: ["01016"] };
    const made = table(layout);
    expect(deckTopFaceUp(made.state, 0, made.ctx)).toBe(true);
    const blanked = table({ ...layout, modified: blank("142002") });
    expect(deckTopFaceUp(blanked.state, 0, blanked.ctx)).toBe(false);
  });
});
