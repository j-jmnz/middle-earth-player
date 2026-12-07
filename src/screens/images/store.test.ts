// The image store's withdraw (store.ts): a fan-made Remove takes a picture's file out of the store and tells its readers, so a card goes back to its text.
import { describe, expect, it, vi } from "vitest";

import { cachedImage, imageSnapshotView, publishCachedImage, subscribeImageSnapshot, withdrawCachedImage } from "./store";

describe("withdrawCachedImage", () => {
  it("removes the file, moves the revision and tells the snapshot listeners once", () => {
    publishCachedImage("fan-1", { uri: "file:///a", width: 1, height: 2 });
    const before = imageSnapshotView();
    const listener = vi.fn();
    const off = subscribeImageSnapshot(listener);
    withdrawCachedImage("fan-1");
    off();
    expect(cachedImage("fan-1")).toBeNull();
    expect(imageSnapshotView().revision).toBe(before.revision + 1);
    expect(imageSnapshotView().count).toBe(before.count - 1);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("does nothing for a code with no file", () => {
    const before = imageSnapshotView();
    withdrawCachedImage("never-here");
    expect(imageSnapshotView()).toBe(before);
  });
});
