import { describe, expect, it, vi } from "vitest";

import type { OnlineRequest } from "../../table/online-bits";
import { PREPARED_CLEAR_ID, preparedRequest } from "./prepared-request";

describe("the dock with a prepared answer", () => {
  it("keeps the waiting title, names the answer and offers Clear", () => {
    const request = preparedRequest({ title: "Waiting for Gimli", what: "Aragorn defends the next attack.", base: null, clear: () => {} });
    expect(request.title).toBe("Waiting for Gimli");
    expect(request.note).toBe("Prepared: Aragorn defends the next attack. It goes when you decide, if you still can.");
    expect(request.primary).toBeNull();
    expect(request.secondary.map((b) => b.label)).toEqual(["Clear the prepared answer"]);
  });
  it("runs clear for its button and the earlier request for the others", () => {
    const clear = vi.fn();
    const answer = vi.fn();
    const base: OnlineRequest = { title: "Waiting for Gimli", primary: { label: "Remind", action: { kind: "close" }, arm: false, testID: "remind" }, secondary: [], answer };
    const request = preparedRequest({ title: null, what: "x", base, clear });
    expect(request.primary).toBe(base.primary);
    request.answer({ label: "", action: { kind: "close" }, arm: false, testID: PREPARED_CLEAR_ID });
    expect(clear).toHaveBeenCalledTimes(1);
    request.answer(base.primary!);
    expect(answer).toHaveBeenCalledTimes(1);
  });
});
