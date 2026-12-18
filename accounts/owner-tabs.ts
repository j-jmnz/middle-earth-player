// The tabs of the owner's statistics page: the filter bar over every view but Devices and Online, and the view each tab draws (owner-client.ts draws the open one again on every change). The views are
// owner-charts.ts's and owner-tables.ts's. Bundled into the page's script (owner-client.generated.ts).
import { devices, gamesTab, overview } from "./owner-charts.ts";
import { choicesOf, playersLabel, RANGES, type OwnerFilter } from "./owner-model.ts";
import { capital, NO_FILTER, type View } from "./owner-state.ts";
import { online } from "./owner-online.ts";
import { enemies, feats, heroes, lineups, recent, scenarios } from "./owner-tables.ts";
import { h, num, picker, segmented } from "./owner-view.ts";

/** The range of the filter, which the Online tab shares with the rest. */
function rangeControl(view: View): HTMLElement {
  const pick = (value: string) => {
    view.state.filter = { ...view.state.filter, range: value };
    view.state.shown = {};
    view.redraw();
  };
  return segmented("Range", RANGES.map((range): [string, string] => [range, range === "all" ? "All" : `${range} days`]), view.state.filter.range, pick);
}

/** The filter bar: a range and a select for each field, over every view but Devices and Online. */
export function filterBar(view: View): HTMLElement {
  const { state } = view;
  const all = view.data.stats.games;
  const set = (key: keyof OwnerFilter) => (value: string) => {
    state.filter = { ...state.filter, [key]: value };
    state.shown = {};
    view.redraw();
  };
  const options = (values: readonly string[], text: (value: string) => string = capital): [string, string][] => values.map((value) => [value, text(value)]);
  const changed = JSON.stringify(state.filter) !== JSON.stringify(NO_FILTER);
  return h(
    "div",
    { class: "filters" },
    rangeControl(view),
    picker("Scenario", options(choicesOf(all, (game) => game.scenario), view.scenario).sort((a, b) => a[1].localeCompare(b[1])), state.filter.scenario, set("scenario")),
    picker("Kind", options(choicesOf(all, (game) => game.kind)), state.filter.kind, set("kind")),
    picker("Difficulty", options(choicesOf(all, (game) => game.difficulty), (value) => value), state.filter.difficulty, set("difficulty")),
    picker("Players", options(choicesOf(all, (game) => String(game.seats)), playersLabel), state.filter.seats, set("seats")),
    picker("Result", [["won", "Won"], ["lost", "Lost"]], state.filter.result, set("result")),
    h(
      "label",
      { class: "check" },
      h("input", {
        type: "checkbox",
        id: "pick-verified",
        checked: state.filter.verified,
        onchange: (event: Event) => {
          state.filter = { ...state.filter, verified: (event.target as HTMLInputElement).checked };
          view.redraw();
        },
      }),
      "Verified only",
    ),
    h("span", { class: "match", text: `${num(view.games.length)} of ${num(all.length)} games` }),
    changed
      ? h("button", {
          type: "button",
          class: "ghost",
          text: "Clear filters",
          onclick: () => {
            state.filter = { ...NO_FILTER };
            view.redraw();
          },
        })
      : null,
  );
}

/** The bar over the open tab: a note on Devices, the range alone on Online (the room tells no game row's other fields), and the whole filter on the rest. */
export function barOf(view: View): HTMLElement {
  if (view.state.tab === "devices") return h("p", { class: "note", text: "The filter does not apply to devices: the count signal names no game." });
  if (view.state.tab !== "online") return filterBar(view);
  return h(
    "div",
    { class: "filters" },
    rangeControl(view),
    h("span", { class: "match", text: "Only the range applies to online games." }),
  );
}

export const RENDER: Record<string, (view: View) => HTMLElement[]> = { overview, devices, games: gamesTab, scenarios, heroes, lineups, enemies, feats, recent, online };
