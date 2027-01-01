// What each button does on the page (pad-actions.ts), over a page of plain boxes: which control a press lands on, and what the table and the layers over it take first.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PadButton } from "./pad-state.ts";

type Control = { id: string; seen: boolean; dataset: Record<string, string>; matches: () => boolean; click: () => void };
const page = vi.hoisted(() => ({ controls: [] as unknown[], current: null as unknown, scrim: null as unknown, modal: false, did: [] as string[], table: null as unknown }));

vi.mock("./controls.ts", () => ({
  controls: () => page.controls,
  current: () => page.current,
  inView: (at: Control) => at.seen,
  moveTo: (at: Control) => { page.current = at; at.seen = true; page.did.push(`to ${at.id}`); },
  press: (at: Control) => page.did.push(`press ${at.id}`),
  lookAt: (at: Control) => page.did.push(`look ${at.id}`),
  openScrim: () => page.scrim,
  modalOpen: () => page.modal,
  topModal: () => null,
  openField: () => null,
  isSlider: () => false,
  scrollerOf: () => null,
  boxOf: () => ({ x: 0, y: 0, w: 10, h: 10 }),
  leave: () => undefined,
  clearMark: () => page.did.push("unmark"),
}));
vi.mock("./table-port.ts", () => ({ shownTable: () => page.table }));

const { padHandlers } = await import("./pad-actions.ts");
const { setPadActive } = await import("./pad-store.ts");
const pad = padHandlers({ back: () => page.did.push("back"), note: () => undefined });

const control = (id: string, seen = true): Control => ({ id, seen, dataset: { testid: id }, matches: () => false, click: () => page.did.push(`click ${id}`) });
// A table that takes B and X, as the drawn one does, and no A.
const table = { shown: () => true, press: (button: PadButton) => (button === "a" || button === "menu" || button === "y" ? false : (page.did.push(`table ${button}`), true)), move: () => false, spots: () => [], at: () => null, leave: () => undefined };
const press = (button: PadButton) => {
  pad.event({ kind: "press", button });
  pad.event({ kind: "release", button });
};

beforeEach(() => {
  vi.stubGlobal("document", { body: {}, querySelector: () => null, documentElement: { toggleAttribute: () => true } });
  vi.stubGlobal("location", { pathname: "/" });
  Object.assign(page, { controls: [], current: null, scrim: null, modal: false, table: null });
  setPadActive(true);
  page.did = [];
});

afterEach(() => vi.unstubAllGlobals());

describe("the pad's buttons", () => {
  it("marks the first control when A has nothing to press, then presses it", () => {
    page.controls = [control("first"), control("second")];
    press("a");
    press("a");
    expect(page.did).toEqual(["to first", "press first"]);
  });

  it("brings back a control that was scrolled away and does not press it", () => {
    page.current = control("gone", false);
    press("a");
    expect(page.did).toEqual(["to gone"]);
  });

  it("starts a direction from what is in view when the marked control was scrolled away", () => {
    page.current = control("gone", false);
    page.controls = [page.current, control("seen")];
    pad.event({ kind: "move", to: "down" });
    expect(page.did).toEqual(["to seen"]);
  });

  it("opens the table menu with Menu, closes it with Menu, and closes nothing else", () => {
    page.table = table;
    page.controls = [control("table-menu")];
    press("menu");
    page.controls = [];
    press("menu");
    page.scrim = control("table-menu-scrim");
    press("menu");
    expect(page.did).toEqual(["click table-menu", "table b"]);
  });

  it("closes a card's menu with B, and lets no button but A act under it", () => {
    page.table = table;
    page.scrim = control("card-menu-scrim");
    page.current = control("card-menu-point");
    for (const button of ["x", "y", "lb", "view", "a", "b"] as const) press(button);
    expect(page.did).toEqual(["press card-menu-point", "click card-menu-scrim"]);
  });

  it("reads the card of the marked row with Y", () => {
    page.current = control("row");
    press("y");
    expect(page.did).toEqual(["look row"]);
  });

  it("goes to the hub beside this one with LB and RB, past no end, and leaves a hub's B alone", () => {
    page.controls = ["campaigns-tab", "scenarios-tab", "decks-tab"].map((id) => control(id));
    vi.stubGlobal("location", { pathname: "/scenarios" });
    for (const button of ["rb", "lb", "b"] as const) press(button);
    vi.stubGlobal("location", { pathname: "/" });
    press("lb");
    expect(page.did).toEqual(["click decks-tab", "click campaigns-tab"]);
  });

  it("goes back with B from a pushed screen that has the sidebar beside it, where LB and RB do nothing", () => {
    page.controls = [control("campaigns-tab"), control("scenarios-tab")];
    vi.stubGlobal("location", { pathname: "/feats" });
    for (const button of ["rb", "b"] as const) press(button);
    expect(page.did).toEqual(["back"]);
  });

  it("opens Settings with Menu, or the hubs' menu that holds it", () => {
    page.controls = [control("settings-open"), control("hub-menu-open")];
    press("menu");
    page.controls = [control("hub-menu-open")];
    press("menu");
    expect(page.did).toEqual(["click settings-open", "click hub-menu-open"]);
  });

  it("starts in the open reading panel, not on what is beside it", () => {
    const line = control("log-round-1");
    page.controls = [control("threat-0"), line];
    vi.stubGlobal("document", { ...document, querySelector: () => ({ contains: (at: unknown) => at === line }) });
    pad.event({ kind: "move", to: "down" });
    expect(page.did).toEqual(["to log-round-1"]);
  });

  it("forgets the marked field once another input takes over", () => {
    setPadActive(false);
    expect(page.did).toEqual(["unmark"]);
  });
});
