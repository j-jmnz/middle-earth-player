import { describe, expect, it } from "vitest";

import { SYNC_RESULT_BYTES, giveBackSyncBuffers, takeSyncBuffers } from "./sync-buffers";

describe("takeSyncBuffers", () => {
  it("hands the same pair to each call that gave it back", () => {
    const first = takeSyncBuffers();
    expect(first.lockBuffer.byteLength).toBe(4);
    expect(first.resultBuffer.byteLength).toBe(SYNC_RESULT_BYTES);
    giveBackSyncBuffers(first);
    const second = takeSyncBuffers();
    expect(second.resultBuffer).toBe(first.resultBuffer);
    expect(second.lockBuffer).toBe(first.lockBuffer);
    giveBackSyncBuffers(second);
  });
  it("makes a new pair after a call that never gave its pair back (a timeout: the worker may still write there)", () => {
    const lost = takeSyncBuffers();
    const next = takeSyncBuffers();
    expect(next.resultBuffer).not.toBe(lost.resultBuffer);
    expect(next.lockBuffer).not.toBe(lost.lockBuffer);
    giveBackSyncBuffers(next);
  });
});
