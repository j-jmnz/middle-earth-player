// The table's key relay on the web (table-keys.ts): which keys it sends to the root, and that it lets go.
import { afterEach, describe, expect, it, vi } from "vitest";

import { altTaken, askKeeps, closesSheet, closesStops, movesFocus, relayed, relayKeys, relays, stopsKeeps, takes, typingIn } from "./table-keys.ts";
import { keyPrefs } from "../../ui/web/key-prefs.ts";
import { shortcutSheet } from "../../ui/web/shortcut-sheet-store.ts";
import { stopsAsk, stopsPanel } from "../../ui/web/stops-store.ts";

const inside = new Set<unknown>();
const root = { contains: (node: unknown) => inside.has(node) };
const press = (key: string, extra: Record<string, unknown> = {}) => ({ key, defaultPrevented: false, target: { tagName: "BODY" }, ...extra });

afterEach(() => {
  inside.clear();
  vi.unstubAllGlobals();
});

describe("typingIn", () => {
  it("is true in a field, a select and an editable box, and false anywhere else", () => {
    for (const target of [{ tagName: "INPUT" }, { tagName: "TEXTAREA" }, { tagName: "SELECT" }, { tagName: "DIV", isContentEditable: true }]) expect(typingIn(target)).toBe(true);
    expect(typingIn({ tagName: "BUTTON" })).toBe(false);
    expect(typingIn(null)).toBe(false);
  });
});

describe("an arrow under a card preview", () => {
  it("is sent to the root from outside it, as Escape is, and is not taken by the capture listener", () => {
    for (const key of ["ArrowUp", "ArrowDown"]) {
      expect(relays(press(key), root)).toBe(true);
      expect(takes(press(key), root)).toBe(false);
    }
    expect(relays(press("ArrowUp", { repeat: true }), root)).toBe(false);
    expect(relays(press("ArrowDown"), root, false)).toBe(false);
  });

  it("leaves Up to the open hand, which takes it as a look, and Down to the page", () => {
    const hand = { ready: true, keyed: false, open: true };
    expect(takes(press("ArrowUp"), root, true, false, hand)).toBe(true);
    expect(takes(press("ArrowDown"), root, true, false, hand)).toBe(false);
    expect(takes(press("ArrowUp"), root, true, false, { ready: true, keyed: false, open: false })).toBe(false);
  });
});

describe("S and the arrows with a hand open", () => {
  it("takes S for the Pauses panel with the hand open, and Up for the hand's look, while only a preview takes Up when no hand is open", () => {
    const hand = { ready: true, keyed: false, open: true };
    expect(takes(press("s"), root, true, false, hand)).toBe(true);
    expect(takes(press("ArrowUp"), root, true, false, hand)).toBe(true);
    expect(relays(press("ArrowUp"), root, true, hand)).toBe(false);
    expect(relays(press("ArrowUp"), root, true, { ready: true, keyed: false, open: false })).toBe(true);
  });
});

describe("relays", () => {
  it("sends Escape and Undo pressed outside the root", () => {
    expect(relays(press("Escape"), root)).toBe(true);
    expect(relays(press("z", { ctrlKey: true }), root)).toBe(true);
    expect(relays(press("Z", { shiftKey: false }), root)).toBe(true);
  });

  it("leaves a key pressed inside the root, which reaches it by itself", () => {
    const button = { tagName: "DIV" };
    inside.add(button);
    expect(relays(press("Escape", { target: button }), root)).toBe(false);
  });

  it("leaves the dock's keys to the capture listener, and Z with the shortcuts off", () => {
    expect(relays(press(" "), root)).toBe(false);
    expect(relays(press("1"), root)).toBe(false);
    expect(relays(press("z"), root, false)).toBe(false);
    expect(relays(press("z", { ctrlKey: true }), root, false)).toBe(true);
  });

  it("leaves every other key, a repeat, a handled key, typing in a field and a page with no table", () => {
    expect(relays(press("a"), root)).toBe(false);
    expect(relays(press("Enter"), root)).toBe(false);
    expect(relays(press("z", { repeat: true }), root)).toBe(false);
    expect(relays(press("Escape", { defaultPrevented: true }), root)).toBe(false);
    expect(relays(press("z", { target: { tagName: "INPUT" } }), root)).toBe(false);
    expect(relays(press("Escape"), null)).toBe(false);
  });
});

describe("takes", () => {
  // A react-native-web button: a div with a role, which the CONTROL selector matches.
  const control = { tagName: "DIV", matches: () => true };

  it("takes Space, a number and ? wherever they are pressed, inside the root too", () => {
    inside.add(control);
    expect(takes(press(" ", { target: control }), root)).toBe(true);
    expect(takes(press("2"), root)).toBe(true);
    expect(takes(press("?", { shiftKey: true }), root)).toBe(true);
  });

  it("leaves Space to a control the keyboard moved to, but not to one a click focused, and never a number", () => {
    expect(takes(press(" ", { target: control }), root, true, true)).toBe(false);
    expect(takes(press(" ", { target: control }), root, true, false)).toBe(true);
    expect(takes(press(" ", { target: { tagName: "BODY", matches: () => false } }), root, true, true)).toBe(true);
    expect(takes(press("1", { target: control }), root, true, true)).toBe(true);
  });

  it("leaves Escape and Undo, typing, a handled key, the shortcuts off and a page with no table", () => {
    expect(takes(press("Escape"), root)).toBe(false);
    expect(takes(press("z"), root)).toBe(false);
    expect(takes(press(" ", { target: { tagName: "INPUT" } }), root)).toBe(false);
    expect(takes(press(" ", { defaultPrevented: true }), root)).toBe(false);
    expect(takes(press(" "), root, false)).toBe(false);
    expect(takes(press(" "), null)).toBe(false);
  });
});

describe("the hand's keys", () => {
  const drawn = { ready: true, keyed: false };
  const raised = { ready: true, keyed: true };
  const control = { tagName: "DIV", matches: () => true };

  it("takes the arrows only while a drawn hand takes keys, so a list table keeps them", () => {
    expect(takes(press("ArrowRight"), root, true, false, drawn)).toBe(true);
    expect(takes(press("ArrowRight"), root, true, false, { ready: false, keyed: false })).toBe(false);
    expect(takes(press("ArrowRight"), root, false, false, drawn)).toBe(false);
  });

  it("takes Enter, Up, Down and Escape only while a key holds the hand open, and Escape then never goes to the root's Back", () => {
    for (const key of ["Enter", "ArrowUp", "ArrowDown", "Escape"]) {
      expect(takes(press(key), root, true, false, raised)).toBe(true);
      expect(takes(press(key), root, true, false, drawn)).toBe(false);
    }
    expect(relays(press("Escape"), root, true, raised)).toBe(false);
    expect(relays(press("Escape"), root, true, drawn)).toBe(true);
  });

  it("leaves Left and Right to a slider, as a volume row moves on them", () => {
    const slider = { tagName: "DIV", matches: (selector: string) => selector.includes("slider") };
    expect(takes(press("ArrowRight", { target: slider }), root, true, false, drawn)).toBe(false);
  });

  it("takes Enter as the confirm after the hand's Enter, and leaves it to a control the keyboard moved to", () => {
    const confirming = { ready: true, keyed: false, confirms: true };
    expect(takes(press("Enter"), root, true, false, confirming)).toBe(true);
    expect(takes(press("Enter", { target: control }), root, true, true, confirming)).toBe(false);
    expect(takes(press("Enter"), root, true, false, drawn)).toBe(false);
  });

  it("leaves Enter to a control the keyboard moved to", () => {
    expect(takes(press("Enter", { target: control }), root, true, true, raised)).toBe(false);
    expect(takes(press("Enter", { target: control }), root, true, false, raised)).toBe(true);
  });
});

describe("movesFocus", () => {
  it("is Tab only", () => {
    expect(movesFocus("Tab")).toBe(true);
    expect(["ArrowDown", " ", "Enter", "1"].map(movesFocus)).toEqual([false, false, false, false]);
  });
});

describe("closesSheet", () => {
  it("is Escape, ? or Space, never a held key", () => {
    expect(closesSheet({ key: "Escape" })).toBe(true);
    expect(closesSheet({ key: "?" })).toBe(true);
    expect(closesSheet({ key: " " })).toBe(true);
    expect(closesSheet({ key: "Tab" })).toBe(false);
    expect(closesSheet({ key: " ", repeat: true })).toBe(false);
  });
});

describe("closesStops and stopsKeeps", () => {
  it("closes the panel on Escape or S, the question on Escape only, never on a held key or a chord", () => {
    expect(closesStops({ key: "Escape" }, true)).toBe(true);
    expect(closesStops({ key: "s" }, true)).toBe(true);
    expect(closesStops({ key: "S" }, true)).toBe(true);
    expect(closesStops({ key: "s" }, false)).toBe(false);
    expect(closesStops({ key: "Escape" }, false)).toBe(true);
    expect(closesStops({ key: "s", repeat: true }, true)).toBe(false);
    expect(closesStops({ key: "s", ctrlKey: true }, true)).toBe(false);
  });

  it("leaves Tab, Enter, Space and the preset group's arrows to the panel's controls", () => {
    expect(["Tab", "Enter", " ", "ArrowLeft", "ArrowDown", "Home", "End"].map((key) => stopsKeeps({ key }))).toEqual([true, true, true, true, true, true, true]);
    expect(["s", "z", "1", "PageDown"].map((key) => stopsKeeps({ key }))).toEqual([false, false, false, false]);
  });

  // A target that is a control of the first-game question's sheet, one on its scrim, and the sheet's title.
  const node = (control: boolean, sheet: boolean) => ({ matches: () => control, closest: () => (sheet ? {} : null) });
  it("lets Enter and Space through in the question only from one of its own controls", () => {
    expect(askKeeps({ key: " ", target: node(true, true) })).toBe(true);
    expect(askKeeps({ key: "Enter", target: node(true, true) })).toBe(true);
    // The scrim is a control, but not the sheet's; the title is in the sheet, but no control.
    expect(askKeeps({ key: " ", target: node(true, false) })).toBe(false);
    expect(askKeeps({ key: "Enter", target: node(false, true) })).toBe(false);
    expect(askKeeps({ key: " ", target: { tagName: "BODY" } })).toBe(false);
    expect(askKeeps({ key: "Tab", target: { tagName: "BODY" } })).toBe(true);
    expect(["ArrowDown", "s", "z"].map((key) => askKeeps({ key, target: node(true, true) }))).toEqual([false, false, false]);
  });
});

// A page with a table root and a window whose listeners the test calls by hand, a capture listener under its own name.
function stubPage() {
  const listeners = new Map<string, (event: unknown) => void>();
  const dispatched: { type: string; key: string }[] = [];
  const page = { visible: true };
  const table = { contains: () => false, checkVisibility: () => page.visible, dispatchEvent: (event: { type: string; key: string }) => dispatched.push(event) };
  class FakeKeyboardEvent {
    type: string;
    key: string;
    constructor(type: string, init: { key: string }) {
      this.type = type;
      this.key = init.key;
    }
  }
  vi.stubGlobal("KeyboardEvent", FakeKeyboardEvent);
  vi.stubGlobal("document", { querySelector: () => table });
  vi.stubGlobal("window", {
    addEventListener: (type: string, listener: (event: unknown) => void, capture?: boolean) => listeners.set(`${type}${capture === true ? " capture" : ""}`, listener),
    removeEventListener: (type: string, listener: (event: unknown) => void, capture?: boolean) => {
      const name = `${type}${capture === true ? " capture" : ""}`;
      if (listeners.get(name) === listener) listeners.delete(name);
    },
  });
  return { listeners, dispatched, page };
}

// A key event the listeners can stop.
const event = (key: string) => {
  const stopped = { prevented: false, stopped: false };
  return { stopped, event: { ...press(key), preventDefault: () => (stopped.prevented = true), stopPropagation: () => (stopped.stopped = true) } };
};

describe("relayKeys", () => {
  it("sends Escape to the root as a key down, not to a hidden root, and unbinds", () => {
    const { listeners, dispatched, page } = stubPage();
    const unbind = relayKeys();
    listeners.get("keydown")?.(press("Escape"));
    listeners.get("keydown")?.(press("a"));
    expect(dispatched).toMatchObject([{ type: "keydown", key: "Escape" }]);
    page.visible = false;
    listeners.get("keydown")?.(press("z"));
    expect(dispatched).toHaveLength(1);
    unbind();
    expect(listeners.size).toBe(0);
  });

  it("takes Space before any control, sends it to the root marked as relayed, and lets the copy pass", () => {
    const { listeners, dispatched } = stubPage();
    const unbind = relayKeys();
    const space = event(" ");
    listeners.get("keydown capture")?.(space.event);
    expect(space.stopped).toEqual({ prevented: true, stopped: true });
    expect(dispatched).toMatchObject([{ key: " " }]);
    expect(relayed(dispatched[0])).toBe(true);
    expect(relayed(space.event)).toBe(false);
    listeners.get("keydown capture")?.(dispatched[0]);
    expect(dispatched).toHaveLength(1);
    unbind();
  });

  it("closes the open shortcut list on Escape and sends nothing to the table", () => {
    const { listeners, dispatched } = stubPage();
    const unbind = relayKeys();
    shortcutSheet.getState().set(true);
    const escape = event("Escape");
    listeners.get("keydown capture")?.(escape.event);
    // A stopped key never reaches the window's own bubble listener.
    if (!escape.stopped.stopped) listeners.get("keydown")?.(escape.event);
    expect(shortcutSheet.getState().open).toBe(false);
    expect(escape.stopped.stopped).toBe(true);
    expect(dispatched).toHaveLength(0);
    unbind();
  });

  it("stops Z and every other key while the list is open, leaves Tab and Enter to it, and keeps it open", () => {
    const { listeners, dispatched } = stubPage();
    const unbind = relayKeys();
    shortcutSheet.getState().set(true);
    const undo = event("z");
    const tab = event("Tab");
    listeners.get("keydown capture")?.(undo.event);
    listeners.get("keydown capture")?.(tab.event);
    expect(undo.stopped).toEqual({ prevented: true, stopped: true });
    expect(tab.stopped).toEqual({ prevented: false, stopped: false });
    expect(shortcutSheet.getState().open).toBe(true);
    expect(dispatched).toHaveLength(0);
    shortcutSheet.getState().set(false);
    unbind();
  });

  it("sends no arrow to the hand or a preview under the Pauses panel or its question, and leaves the panel's arrows to its presets", () => {
    const { listeners, dispatched } = stubPage();
    const unbind = relayKeys();
    stopsPanel.getState().set(true);
    const up = event("ArrowUp");
    listeners.get("keydown capture")?.(up.event);
    listeners.get("keydown")?.(press("ArrowUp"));
    expect(up.stopped.stopped).toBe(false);
    stopsPanel.getState().set(false);
    keyPrefs.getState().hydrate({ shortcuts: true, hints: true, stopsAsked: false, fit: true });
    stopsAsk.getState().set(true);
    const down = event("ArrowDown");
    listeners.get("keydown capture")?.(down.event);
    listeners.get("keydown")?.(press("ArrowDown"));
    expect(down.stopped).toEqual({ prevented: true, stopped: true });
    expect(dispatched).toHaveLength(0);
    stopsAsk.getState().set(false);
    unbind();
  });

  it("closes the open Pauses panel on S, keeps Space and Tab for its switches, and stops every other key", () => {
    const { listeners, dispatched } = stubPage();
    const unbind = relayKeys();
    stopsPanel.getState().set(true);
    const space = event(" ");
    const tab = event("Tab");
    const undo = event("z");
    for (const pressed of [space, tab, undo]) listeners.get("keydown capture")?.(pressed.event);
    expect(space.stopped.stopped).toBe(false);
    expect(tab.stopped.stopped).toBe(false);
    expect(undo.stopped).toEqual({ prevented: true, stopped: true });
    expect(stopsPanel.getState().open).toBe(true);
    const s = event("s");
    listeners.get("keydown capture")?.(s.event);
    expect(stopsPanel.getState().open).toBe(false);
    expect(s.stopped.stopped).toBe(true);
    // A key the panel kept does not reach the table through the bubble listener either.
    stopsPanel.getState().set(true);
    listeners.get("keydown")?.(press("Escape"));
    expect(dispatched).toHaveLength(0);
    stopsPanel.getState().set(false);
    unbind();
  });

  it("closes the first-game question on Escape and marks it asked, and ignores S", () => {
    const { listeners } = stubPage();
    const unbind = relayKeys();
    keyPrefs.getState().hydrate({ shortcuts: true, hints: true, stopsAsked: false, fit: true });
    stopsAsk.getState().set(true);
    const s = event("s");
    listeners.get("keydown capture")?.(s.event);
    expect(stopsAsk.getState().open).toBe(true);
    listeners.get("keydown capture")?.(event("Escape").event);
    expect(stopsAsk.getState().open).toBe(false);
    expect(keyPrefs.getState().prefs.stopsAsked).toBe(true);
    unbind();
  });

  it("keeps the first-game question open on Space and Enter while the focus is on its scrim or title, and on an answer lets them through", () => {
    const { listeners } = stubPage();
    const unbind = relayKeys();
    keyPrefs.getState().hydrate({ shortcuts: true, hints: true, stopsAsked: false, fit: true });
    stopsAsk.getState().set(true);
    const onScrim = { ...event(" ").event, target: { matches: () => true, closest: () => null } };
    const onTitle = { ...event("Enter").event, target: { matches: () => false, closest: () => ({}) } };
    const onAnswer = { ...event(" ").event, target: { matches: () => true, closest: () => ({}) } };
    let stopped = 0;
    for (const pressed of [onScrim, onTitle, onAnswer]) {
      pressed.stopPropagation = () => {
        stopped += 1;
        return true;
      };
      listeners.get("keydown capture")?.(pressed);
    }
    expect(stopped).toBe(2);
    expect(stopsAsk.getState().open).toBe(true);
    expect(keyPrefs.getState().prefs.stopsAsked).toBe(false);
    stopsAsk.getState().set(false);
    unbind();
  });
});

describe("a bare Alt", () => {
  it("is taken on the shown table with the shortcuts on, in a field it is not, and Alt with another key is the system's", () => {
    expect(altTaken(press("Alt", { altKey: true }), root)).toBe(true);
    expect(altTaken(press("Alt"), root)).toBe(true);
    expect(altTaken(press("Alt"), null)).toBe(false);
    expect(altTaken(press("Alt"), root, false)).toBe(false);
    expect(altTaken({ ...press("Alt"), target: { tagName: "INPUT" } }, root)).toBe(false);
    for (const extra of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }]) expect(altTaken(press("Alt", extra), root)).toBe(false);
    for (const other of ["F4", "Tab", "ArrowLeft", "z"]) expect(altTaken(press(other, { altKey: true }), root)).toBe(false);
  });

  it("has its press and release stopped by the relay, only while the table is shown and the shortcuts are on, and nothing else of it", () => {
    const { listeners, dispatched, page } = stubPage();
    const unbind = relayKeys();
    const down = event("Alt");
    listeners.get("keydown capture")?.(down.event);
    expect(down.stopped).toEqual({ prevented: true, stopped: false });
    const up = event("Alt");
    listeners.get("keyup capture")?.(up.event);
    expect(up.stopped).toEqual({ prevented: true, stopped: false });
    const f4 = event("F4");
    listeners.get("keydown capture")?.({ ...f4.event, altKey: true });
    expect(f4.stopped.prevented).toBe(false);
    const chord = event("Alt");
    listeners.get("keydown capture")?.({ ...chord.event, ctrlKey: true });
    expect(chord.stopped.prevented).toBe(false);
    page.visible = false;
    const hidden = event("Alt");
    listeners.get("keyup capture")?.(hidden.event);
    expect(hidden.stopped.prevented).toBe(false);
    page.visible = true;
    keyPrefs.getState().update({ shortcuts: false });
    const off = event("Alt");
    listeners.get("keydown capture")?.(off.event);
    expect(off.stopped.prevented).toBe(false);
    keyPrefs.getState().update({ shortcuts: true });
    expect(dispatched).toHaveLength(0);
    unbind();
    expect(listeners.size).toBe(0);
  });
});
