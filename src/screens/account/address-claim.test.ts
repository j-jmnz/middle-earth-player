// The claim is read from the route's parameter, taken once and removed from the address (src/screens/account/address-claim.ts).
import { beforeEach, describe, expect, it } from "vitest";

import { claimParam, removeClaim, resetTaken, takeOnce } from "./address-claim";

beforeEach(resetTaken);

describe("claimParam", () => {
  it("takes one value in the server's form and nothing else", () => {
    expect(claimParam("abcDEF_123-xyz")).toBe("abcDEF_123-xyz");
    for (const bad of [undefined, "", ["a", "b"], "a b", "a%20b", "x".repeat(129), "../x", "a&b=c"]) expect(claimParam(bad), String(bad)).toBeNull();
  });
});

describe("takeOnce", () => {
  it("gives a claim once, even when the same parameter is read again, and a new one after", () => {
    expect(takeOnce(null)).toBeNull();
    expect(takeOnce("abc")).toBe("abc");
    expect(takeOnce("abc")).toBeNull();
    expect(takeOnce("def")).toBe("def");
    expect(takeOnce(null)).toBeNull();
  });
});

describe("removeClaim", () => {
  it("replaces the web page's history entry", () => {
    const calls: string[] = [];
    removeClaim({ web: true, replacePage: () => calls.push("replace"), setParams: () => calls.push("params") });
    expect(calls).toEqual(["replace"]);
  });

  it("removes the router's parameter on the phone", () => {
    const calls: string[] = [];
    removeClaim({ web: false, replacePage: () => calls.push("replace"), setParams: () => calls.push("params") });
    expect(calls).toEqual(["params"]);
  });
});
