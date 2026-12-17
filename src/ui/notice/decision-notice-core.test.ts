// The tab title and the notification of a decision that came to the player (src/ui/notice/decision-notice-core.ts): only while the window is hidden, the title back when it is in front or the player acted, one notification at a time and only with the permission.
import { describe, expect, it } from "vitest";

import { createNoticeCore, NOTICE_TAG, type NoticeHost, type NoticePermission } from "./decision-notice-core.ts";

function page(options: { hidden?: boolean; permission?: NoticePermission } = {}) {
  const state = { hidden: options.hidden ?? true, title: "Middle-earth", permission: options.permission ?? "granted", shown: [] as string[], closed: 0, listeners: new Set<() => void>() };
  const host: NoticeHost = {
    hidden: () => state.hidden,
    title: () => state.title,
    setTitle: (title) => void (state.title = title),
    onShown: (listener) => {
      state.listeners.add(listener);
      return () => void state.listeners.delete(listener);
    },
    permission: () => state.permission,
    show: (title, body, tag) => {
      state.shown.push(`${tag}|${title}|${body}`);
      return { close: () => void (state.closed += 1) };
    },
  };
  const front = (): void => {
    state.hidden = false;
    for (const listener of [...state.listeners]) listener();
  };
  return { state, host, front };
}

const WHAT = { title: "Your decision · Passage Through Mirkwood", body: "Sam: Passed", notify: true };

describe("the decision notice", () => {
  it("changes the title and notifies while the window is hidden, and puts the title back when it comes to the front", () => {
    const { state, host, front } = page();
    const notice = createNoticeCore(host);
    notice.raise(WHAT);
    expect(state.title).toBe(WHAT.title);
    expect(state.shown).toEqual([`${NOTICE_TAG}|${WHAT.title}|${WHAT.body}`]);
    front();
    expect(state.title).toBe("Middle-earth");
    expect(state.closed).toBe(1);
    expect(state.listeners.size).toBe(0);
  });

  it("does nothing while the window is visible", () => {
    const { state, host } = page({ hidden: false });
    createNoticeCore(host).raise(WHAT);
    expect(state).toMatchObject({ title: "Middle-earth", shown: [] });
    expect(state.listeners.size).toBe(0);
  });

  it("notifies only when the player turned it on and the browser allowed it", () => {
    for (const [notify, permission] of [[false, "granted"], [true, "denied"], [true, "default"], [true, "unsupported"]] as const) {
      const { state, host } = page({ permission });
      createNoticeCore(host).raise({ ...WHAT, notify });
      expect(state.shown, `${notify} ${permission}`).toEqual([]);
      expect(state.title).toBe(WHAT.title);
    }
  });

  it("keeps the first title through a second decision, replaces the notification and restores both on clear", () => {
    const { state, host } = page();
    const notice = createNoticeCore(host);
    notice.raise(WHAT);
    notice.raise({ ...WHAT, body: "Sam: Kept the hand" });
    expect(state.shown).toHaveLength(2);
    expect(state.closed).toBe(1);
    expect(state.listeners.size).toBe(1);
    notice.clear();
    expect(state.title).toBe("Middle-earth");
    expect(state.closed).toBe(2);
    expect(state.listeners.size).toBe(0);
    notice.clear();
    expect(state.title).toBe("Middle-earth");
  });

  it("leaves the table's title alone when nothing was raised", () => {
    const { state, host } = page();
    createNoticeCore(host).dispose();
    expect(state.title).toBe("Middle-earth");
  });
});
