import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { send } from "../../../test/harness/scene.ts";
import { idOf, opened, tableFromLayout } from "../../../test/harness/scene-kit.ts";

import { firstShares, shareLimit, tapShare, triggerRequest, type PayRequest } from "./pay.ts";

// Rules: rr.resource-match, rr.cost (data/rules/entries.json). The pay sheet's first guess follows a card's rule on how many
// different pools pay for it (PayDistinctHeroes): "from 3 different heroes' pools", "from a single hero's resource pool".

const pools = [
  { heroId: "a", max: 3 },
  { heroId: "b", max: 2 },
  { heroId: "c", max: 1 },
];
const request = (distinct?: PayRequest["distinct"], total = 3): PayRequest => ({ seat: 0, cardId: "x", total, exact: true, pools, ...(distinct ? { distinct } : {}) });

describe("the first guess at a payment", () => {
  it("takes each pool in order when the card names no rule", () => {
    expect(firstShares(request())).toEqual([{ id: "a", amount: 3 }]);
  });

  it("spreads one resource over each of the first pools for '3 different heroes', then fills in order", () => {
    expect(firstShares(request({ min: 3 }))).toEqual([{ id: "a", amount: 1 }, { id: "b", amount: 1 }, { id: "c", amount: 1 }]);
    expect(firstShares(request({ min: 3 }, 5))).toEqual([{ id: "a", amount: 3 }, { id: "b", amount: 1 }, { id: "c", amount: 1 }]);
  });

  it("names the first single pool that holds it all for 'a single hero's resource pool'", () => {
    expect(firstShares({ ...request({ max: 1 }, 2), pools: [{ heroId: "c", max: 1 }, ...pools.slice(0, 2)] })).toEqual([{ id: "a", amount: 2 }]);
  });

  it("is empty when no one pool holds it all, so the sheet cannot confirm a split the card forbids", () => {
    expect(firstShares({ ...request({ max: 1 }, 2), pools: [{ heroId: "c", max: 1 }, { heroId: "d", max: 1 }] })).toEqual([]);
  });
});

// Bifur (03002:A:1): "Pay 1 resource from a hero's resource pool to add 1 resource to Bifur's resource pool." The first guess
// pays from another hero; Bifur's own pool is still offered, last (issue #131). The table is told his card,
// then a hero stand-in takes his code.
describe("the first guess for an effect that pays back into its own pool", () => {
  const bifurTable = (resources: number) => {
    const made = tableFromLayout("the-oath", { heroResources: resources }, { extra: ["03002"] });
    const card = made.state.cards[made.hero];
    if (!card) throw new Error("no hero");
    const state = { ...made.state, cards: { ...made.state.cards, [made.hero]: { ...card, code: "03002", resources: 1 } } };
    const effect = EFFECTS.find((record) => record.id === "03002:action:1");
    if (!effect) throw new Error("no Bifur record");
    return { request: triggerRequest(state, made.ctx, made.hero, effect), bifur: made.hero };
  };

  it("does not take the resource from Bifur while another hero can pay", () => {
    const { request, bifur } = bifurTable(1);
    if (!request) throw new Error("no request");
    expect(request.pools.at(-1)?.heroId).toBe(bifur);
    const shares = firstShares(request);
    expect(shares).toHaveLength(1);
    expect(shares[0]?.id).not.toBe(bifur);
  });

  it("names Bifur when only his pool holds a resource", () => {
    const { request, bifur } = bifurTable(0);
    if (!request) throw new Error("no request");
    expect(firstShares(request)).toEqual([{ id: bifur, amount: 1 }]);
  });
});

describe("an X cost with a top (MaxX)", () => {
  // Breath of Arda: the pay sheet adds one resource a tap and stops when the shares reach the top; a tap after that takes them back.
  it("stops the shares at the top of X", () => {
    const sheet = { exact: false, total: 0, cap: 2 };
    expect(shareLimit(sheet)).toBe(2);
    expect(shareLimit({ exact: false, total: 0 })).toBeNull();
    const one = tapShare([], "a", 5, shareLimit(sheet));
    const two = tapShare(one, "b", 5, shareLimit(sheet));
    expect(two.reduce((sum, share) => sum + share.amount, 0)).toBe(2);
    expect(tapShare(two, "a", 5, shareLimit(sheet)).find((share) => share.id === "a")).toBeUndefined();
  });
});

describe("505044:A:3 The One Ring doubles a cost the pay request asks for", () => {
  it("01011:A:1 Glorfindel with the Ring and 1 chosen is paid 2 resources, and the request asks for 2", () => {
    const table = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Quest", heroes: [{ code: "01011", resources: 2 } as never], play: [{ code: "01016", damage: 1 }], attached: [{ code: "505044", to: "01011" }], mirror: { log: [[]] } }, { extra: ["01011", "01016"] });
    const hero = idOf(table.state, "01011");
    const state = { ...table.state, mirror: { ...table.state.mirror!, doubled: { [hero]: 1 } } };
    const effect = EFFECTS.find((record) => record.id === "01011:action:1")!;
    expect(triggerRequest(state, table.ctx, hero, effect)?.total).toBe(2);
    const done = send(opened(table, state), { type: "Trigger", cardId: hero, effectId: "01011:action:1", payments: [{ heroId: hero, amount: 2 }] } as never, table.ctx);
    expect(done.state.cards[hero]?.resources).toBe(0);
  });
});
