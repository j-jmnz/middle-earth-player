// The parts of the real io that need only a browser engine (real-io.ts): random bytes and SHA-256 from the page's crypto, a refusal to run where there is none, and the tab opener.
import { afterEach, describe, expect, it, vi } from "vitest";

import { openInThisTab, pageRandom, pageSha256, pendingFor } from "./real-io";

afterEach(() => vi.unstubAllGlobals());

describe("the page's crypto", () => {
  it("gives random bytes of the length asked and the SHA-256 of a text", async () => {
    expect(pageRandom(32)).toHaveLength(32);
    expect(pageRandom(32)).not.toEqual(pageRandom(32));
    const hex = [...(await pageSha256("abc"))].map((byte) => byte.toString(16).padStart(2, "0")).join("");
    expect(hex).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });

  it("refuses to run where the device has no crypto, never falling back to a guessable source", async () => {
    vi.stubGlobal("crypto", undefined);
    expect(() => pageRandom(32)).toThrow();
    await expect(pageSha256("abc")).rejects.toThrow();
  });
});

describe("leaving the page", () => {
  it("goes to the address in this tab", async () => {
    const assign = vi.fn();
    vi.stubGlobal("location", { assign });
    await openInThisTab("https://account.example/sign-in/google");
    expect(assign).toHaveBeenCalledWith("https://account.example/sign-in/google");
  });

  it("keeps the waiting sign-in in the tab's storage for the web app and in memory elsewhere", () => {
    const sign = { verifier: "v", provider: "google", returnKind: "web", adding: false, startedAt: 1 } as const;
    const kept = new Map<string, string>();
    vi.stubGlobal("sessionStorage", { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), removeItem: (key: string) => void kept.delete(key) });
    pendingFor("web").keep(sign);
    expect(kept.size).toBe(1);
    pendingFor("app").keep({ ...sign, returnKind: "app" });
    expect(kept.size).toBe(1);
  });
});
