// The account server cannot import the feats catalogue (accounts/ imports nothing from src/), so its list of feat ids is held equal to `FEATS` here.
import { describe, expect, it } from "vitest";

import { FEAT_IDS } from "../../accounts/feat-ids.ts";
import { FEATS } from "../../src/campaign/feats/catalogue.ts";

describe("the account server's feat ids", () => {
  it("are the ids of the feats catalogue (edit accounts/feat-ids.ts, then deploy the Worker)", () => {
    expect([...FEAT_IDS].sort()).toEqual(FEATS.map((feat) => feat.id).sort());
  });
});
