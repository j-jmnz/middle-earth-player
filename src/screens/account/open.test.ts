// The seams of the real io (open.ts) with fakes: the web app saves to storage before its tab leaves, and the desktop opens the system browser's window with the address as it is.
import { describe, expect, it } from "vitest";

import { openAfterSaving, openInSystemBrowser } from "./open";

describe("the web app's opener", () => {
  it("saves to storage first and moves the tab after, with the address as given", async () => {
    const order: string[] = [];
    const open = openAfterSaving(
      async () => {
        order.push("saved");
      },
      async (url) => {
        order.push(`go ${url}`);
      },
    );
    await open("https://account.example/sign-in/google?challenge=x&return=web");
    expect(order).toEqual(["saved", "go https://account.example/sign-in/google?challenge=x&return=web"]);
  });

  it("does not move the tab when the save fails", async () => {
    const order: string[] = [];
    const open = openAfterSaving(
      async () => {
        throw new Error("storage full");
      },
      async (url) => {
        order.push(url);
      },
    );
    await expect(open("https://account.example/x")).rejects.toThrow("storage full");
    expect(order).toEqual([]);
  });
});

describe("the desktop's opener", () => {
  it("hands the address to a new window and resolves", async () => {
    const opened: string[] = [];
    await openInSystemBrowser((url) => void opened.push(url))("https://account.example/sign-in/discord?challenge=y&return=poll");
    expect(opened).toEqual(["https://account.example/sign-in/discord?challenge=y&return=poll"]);
  });
});
