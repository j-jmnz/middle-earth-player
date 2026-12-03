// The web app smoke's limit on a check (webapp-smoke-deadline.ts).
import { describe, expect, it } from "vitest";

import { StuckCheck, stuckMessage, withDeadline } from "./webapp-smoke-deadline.ts";

describe("withDeadline", () => {
  it("passes the result of work that ends in time", async () => {
    await expect(withDeadline(Promise.resolve("done"), 200, async () => "never")).resolves.toBe("done");
  });

  it("passes the failure of work that fails in time", async () => {
    await expect(withDeadline(Promise.reject(new Error("broke")), 200, async () => "never")).rejects.toThrow("broke");
  });

  it("fails with the explanation when work is still going after the limit", async () => {
    const stuck = new Promise<string>(() => undefined);
    const error = await withDeadline(stuck, 20, async () => "step 3, the page does not answer").catch((found: unknown) => found);
    expect(error).toBeInstanceOf(StuckCheck);
    expect((error as Error).message).toBe("step 3, the page does not answer");
  });

  it("still fails when the explanation cannot be read", async () => {
    const error = await withDeadline(new Promise<string>(() => undefined), 20, async () => Promise.reject(new Error("no page"))).catch((found: unknown) => found);
    expect((error as Error).message).toContain("the reason could not be read");
  });
});

describe("stuckMessage", () => {
  it("names the check, the step and the page's answer", () => {
    expect(stuckMessage("saved game", "clicking Continue", 240, "an empty evaluate did not answer in 5 s")).toBe('"saved game" did not end in 240 s; last step: clicking Continue; an empty evaluate did not answer in 5 s');
    expect(stuckMessage("x", "", 1, "ok")).toContain("last step: none noted");
  });
});
