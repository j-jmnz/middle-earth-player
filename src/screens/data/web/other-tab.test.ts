// The page lock of the web app's saves (snapshot-store.ts): a second page does not get it, and is told when the first goes. A stand-in for navigator.locks (Node has none).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { holdOnlyPage, OTHER_TAB, whenPageFree } from "./snapshot-store";

type Grant = (lock: object | null) => Promise<unknown> | undefined;

// One lock name, granted in order; a holder releases when its promise settles (never, here: a page holds until it goes).
function lockManager() {
  let held = false;
  const waiting: { grant: Grant; signal: AbortSignal | undefined }[] = [];
  const request = (_name: string, options: { ifAvailable?: boolean; signal?: AbortSignal }, grant: Grant): Promise<unknown> => {
    if (!held) {
      held = true;
      return Promise.resolve(grant({}));
    }
    if (options.ifAvailable) return Promise.resolve(grant(null));
    return new Promise((_resolve, reject) => {
      waiting.push({ grant, signal: options.signal });
      options.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
    });
  };
  return {
    request,
    release(): void {
      held = false;
      const next = waiting.shift();
      if (next && !next.signal?.aborted) {
        held = true;
        void next.grant({});
      }
    },
    waiting: () => waiting.length,
  };
}

let locks: ReturnType<typeof lockManager>;

beforeEach(() => {
  vi.useFakeTimers();
  locks = lockManager();
  vi.stubGlobal("navigator", { locks });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("one page at a time", () => {
  it("lets the first page hold the saves and refuses the second after its tries", async () => {
    expect(await holdOnlyPage()).toBe(true);
    const second = holdOnlyPage();
    await vi.advanceTimersByTimeAsync(5000);
    expect(await second).toBe(false);
  });

  it("names the refusal by one message the database error screen knows", () => {
    expect(OTHER_TAB).toBe("The app is open in another tab");
  });

  it("tells a refused page when the first one is gone", async () => {
    await holdOnlyPage();
    const onFree = vi.fn();
    whenPageFree(onFree);
    expect(onFree).not.toHaveBeenCalled();
    locks.release();
    await vi.advanceTimersByTimeAsync(0);
    expect(onFree).toHaveBeenCalledTimes(1);
  });

  it("stops waiting when cancelled", async () => {
    await holdOnlyPage();
    const onFree = vi.fn();
    const cancel = whenPageFree(onFree);
    cancel();
    await vi.advanceTimersByTimeAsync(0);
    locks.release();
    await vi.advanceTimersByTimeAsync(0);
    expect(onFree).not.toHaveBeenCalled();
  });

  it("lets a browser with no Web Locks through", async () => {
    vi.stubGlobal("navigator", {});
    expect(await holdOnlyPage()).toBe(true);
    expect(() => whenPageFree(() => undefined)()).not.toThrow();
  });
});
