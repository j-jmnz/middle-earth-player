// The sat-down notice store: one notice at a time, dismissed by its own id only, and cleared as a whole.
import { describe, expect, it, vi } from "vitest";

import { clearSeatNotice, clearSeatNoticeFor, dismissSeatNotice, getSeatNotice, raiseSeatNotice, subscribeSeatNotice } from "./notice";

const { raise, clear } = vi.hoisted(() => ({ raise: vi.fn(), clear: vi.fn() }));
vi.mock("../../../ui/notice/decision-notice", () => ({ createDecisionNotice: () => ({ raise, clear, dispose: clear }) }));

describe("the sat-down notice", () => {
  it("shows one notice, replaces it with the next and tells the system notice each time", () => {
    const first = raiseSeatNotice({ code: "a", title: "Sam sat down", body: "Sam sat down at your table.", notify: true });
    expect(getSeatNotice()).toEqual(first);
    expect(raise).toHaveBeenLastCalledWith({ title: "Sam sat down", body: "Sam sat down at your table.", notify: true });
    const second = raiseSeatNotice({ code: "b", title: "Pip sat down", body: "x", notify: false });
    expect(getSeatNotice()?.code).toBe("b");
    expect(second.id).toBeGreaterThan(first.id);
  });

  it("is dismissed by its own id, not by an older one", () => {
    const old = raiseSeatNotice({ code: "a", title: "t", body: "b", notify: false });
    const now = raiseSeatNotice({ code: "b", title: "t", body: "b", notify: false });
    clear.mockClear();
    dismissSeatNotice(old.id);
    expect(getSeatNotice()).toEqual(now);
    expect(clear).not.toHaveBeenCalled();
    dismissSeatNotice(now.id);
    expect(getSeatNotice()).toBeNull();
    expect(clear).toHaveBeenCalledTimes(1);
  });

  it("tells its listeners and clears as a whole", () => {
    const heard = vi.fn();
    const off = subscribeSeatNotice(heard);
    raiseSeatNotice({ code: "a", title: "t", body: "b", notify: false });
    clearSeatNotice();
    expect(getSeatNotice()).toBeNull();
    expect(heard).toHaveBeenCalledTimes(2);
    off();
    raiseSeatNotice({ code: "a", title: "t", body: "b", notify: false });
    expect(heard).toHaveBeenCalledTimes(2);
    clearSeatNotice();
  });
});

describe("the sat-down notice for a waiting room", () => {
  it("goes when the waiting room it leads to opens, and stays for another", () => {
    raiseSeatNotice({ code: "a", title: "t", body: "b", notify: false });
    clearSeatNoticeFor("b");
    expect(getSeatNotice()?.code).toBe("a");
    clearSeatNoticeFor("a");
    expect(getSeatNotice()).toBeNull();
  });
});
