// The one binding of a JSON settings row to a store (settings-row.ts), through a stand-in for the database: what it reads, what it writes and the words of its warnings.
import { describe, expect, it } from "vitest";
import { createStore } from "zustand/vanilla";

import { bindRow, readRow, type SettingsRow } from "./settings-row";

type Prefs = { n: number };
type State = { prefs: Prefs; loaded: boolean };

function fakeDb(stored: unknown, fail: "read" | "write" | null = null) {
  const written: { key: string; value: unknown }[] = [];
  const db = {
    select: () => ({
      from: () => ({
        where: () => ({
          get: () => {
            if (fail === "read") throw new Error("disk");
            return stored === undefined ? undefined : { value: stored };
          },
        }),
      }),
    }),
    insert: () => ({
      values: (row: { key: string; value: unknown }) => ({
        onConflictDoUpdate: () => ({
          run: () => {
            if (fail === "write") throw new Error("full");
            written.push(row);
          },
        }),
      }),
    }),
  };
  return { db: db as never, written };
}

function row() {
  const store = createStore<State>()(() => ({ prefs: { n: 0 }, loaded: false }));
  const binding: SettingsRow<State, Prefs> = {
    key: "demo",
    noun: "Demo settings",
    parse: (value) => ({ n: typeof (value as { n?: unknown } | null)?.n === "number" ? (value as { n: number }).n : 0 }),
    store: { value: (state) => state.prefs, hydrate: (prefs) => store.setState({ prefs }), subscribe: store.subscribe, loaded: () => store.setState({ loaded: true }) },
  };
  return { store, binding };
}

describe("a settings row bound to a store", () => {
  it("reads the stored value through its parser, and the default for a missing row", () => {
    expect(readRow(fakeDb({ n: 3 }).db, "demo", row().binding.parse)).toEqual({ n: 3 });
    expect(readRow(fakeDb(undefined).db, "demo", row().binding.parse)).toEqual({ n: 0 });
  });

  it("loads the row, marks it read and writes each later change under its key", () => {
    const { db, written } = fakeDb({ n: 3 });
    const { store, binding } = row();
    const stop = bindRow(db, binding, () => undefined);
    expect(store.getState()).toMatchObject({ prefs: { n: 3 }, loaded: true });
    store.setState({ loaded: true });
    expect(written).toEqual([]);
    store.setState({ prefs: { n: 4 } });
    expect(written).toEqual([{ key: "demo", value: { n: 4 } }]);
    stop();
    store.setState({ prefs: { n: 5 } });
    expect(written).toHaveLength(1);
  });

  it("warns in the row's own words and goes on with the defaults when the read or a write fails", () => {
    const warnings: string[] = [];
    const bad = fakeDb(null, "read");
    const { store, binding } = row();
    bindRow(bad.db, binding, (text) => warnings.push(text));
    expect(store.getState()).toMatchObject({ prefs: { n: 0 }, loaded: true });
    const full = fakeDb({ n: 1 }, "write");
    const second = row();
    bindRow(full.db, second.binding, (text) => warnings.push(text));
    second.store.setState({ prefs: { n: 2 } });
    expect(warnings).toEqual(["Demo settings did not load (disk); the defaults are used", "Demo settings were not saved (full)"]);
  });
});
