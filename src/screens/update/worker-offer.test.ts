// The update offer the web app shows (src/screens/update/worker-offer.ts): only while a worker waits, the ribbon is open and nothing the page would lose is open.
import { describe, expect, it } from "vitest";

import { WORKER_OFFER } from "../../ui/web/worker-updates.ts";
import { workerOfferFor } from "./worker-offer.ts";

describe("the worker offer", () => {
  it("shows while a worker waits and nothing is held", () => {
    expect(workerOfferFor(true, false, false)).toBe(WORKER_OFFER);
  });

  it("stays away with no waiting worker or once the player closed it", () => {
    expect(workerOfferFor(false, false, false)).toBeNull();
    expect(workerOfferFor(true, true, false)).toBeNull();
  });

  it("stays away while a game is in the stack or the deck editor has unsaved changes", () => {
    expect(workerOfferFor(true, false, true)).toBeNull();
  });
});
