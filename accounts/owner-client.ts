// The script of the owner's statistics page (routes-owner.ts): it reads the data the page holds as JSON, draws the header, the tabs and the filter bar, and draws the open tab again on every change.
// The tab, the filter and the period are kept in this browser's local storage, so the next visit (which signs in again) opens where the last one was. scripts/accounts/owner-client.ts bundles
// this file into owner-client.generated.ts; the page runs it under a nonce (owner-page.ts).
import { cleanFilter } from "./owner-model.ts";
import { PERIODS, TABS, viewOf, type OwnerData, type PageState } from "./owner-state.ts";
import { filterBar, RENDER } from "./owner-tabs.ts";
import { chartTips, h, num } from "./owner-view.ts";

const KEY = "owner-stats";

/** What the last visit kept, unchecked: start() keeps only the values that are still choices. */
function saved(): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function keep(state: PageState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ tab: state.tab, filter: state.filter, period: state.period }));
  } catch {
    // A browser that keeps nothing opens on the Overview next time.
  }
}

function start(): void {
  const data = JSON.parse(document.getElementById("owner-data")?.textContent ?? "null") as OwnerData | null;
  const root = document.getElementById("owner-app");
  if (!data || !root) return;
  const last = saved();
  const state: PageState = {
    tab: TABS.find(([id]) => id === last["tab"])?.[0] ?? "overview",
    filter: cleanFilter(last["filter"], data.stats.games),
    period: PERIODS.find((one) => one === last["period"]) ?? "day",
    scenario: "",
    sorts: {},
    searches: {},
    shown: {},
  };
  const { stats } = data;
  const read = new Date(stats.readAt);
  const head = h(
    "header",
    { class: "top" },
    h("div", {}, h("p", { class: "eyebrow", text: "Middle-earth Player · Owner" }), h("h1", { text: "Statistics" })),
    h("p", {
      class: "note",
      text: `Read ${read.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })} UTC · the newest ${num(stats.games.length)} of ${num(stats.gamesTotal)} games · ${stats.totals ? `public totals made ${new Date(stats.totals.madeAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })} UTC` : "no public totals yet"} · reload to read again`,
    }),
  );
  const tabs = h("nav", { class: "tabs", role: "tablist", "aria-label": "Views" });
  const filters = h("div", {});
  const body = h("div", { class: "body", role: "tabpanel" });
  const draw = (): void => {
    keep(state);
    // The control that had the focus is drawn again: give the focus back to it by its id.
    const focused = document.activeElement?.id ?? "";
    const view = viewOf(data, state, draw);
    tabs.replaceChildren(
      ...TABS.map(([id, label]) =>
        h("button", {
          type: "button",
          role: "tab",
          id: `tab-${id}`,
          class: id === state.tab ? "on" : "",
          "aria-selected": id === state.tab ? "true" : "false",
          text: label,
          onclick: () => {
            state.tab = id;
            draw();
          },
        }),
      ),
    );
    filters.replaceChildren(state.tab === "devices" ? h("p", { class: "note", text: "The filter does not apply to devices: the count signal names no game." }) : filterBar(view));
    body.replaceChildren(...(RENDER[state.tab] ?? RENDER["overview"])(view));
    if (focused) document.getElementById(focused)?.focus();
  };
  root.replaceChildren(head, tabs, filters, body);
  chartTips(root);
  draw();
}

start();
