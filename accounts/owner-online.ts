// The Online tab of the owner's statistics page: how each dealt online game ended (stats/online.ts; docs/architecture.md, Statistics, Online game ends). The room server tells the end, so the filter's
// range applies and its other fields, which name a game row's fields, do not. Bundled into the page's script (owner-client.generated.ts).
import type { OwnerOnline } from "../stats/owner-types.ts";
import { median, percent, rangeStart, histogram } from "./owner-model.ts";
import { endRows, endWords, FINISHED, onlineIn, onlineRates, onlineSeries } from "./owner-online-model.ts";
import { capital, type View } from "./owner-state.ts";
import { barChart, barList, card, dataTable, h, num, pct, shortDay, tile, type Bar, type Column } from "./owner-view.ts";

function rateCard(title: string, ends: readonly OwnerOnline[], keyOf: (end: OwnerOnline) => string, label: (key: string) => string = capital): HTMLElement {
  const lines = onlineRates(ends, keyOf).map((row) => ({ label: label(row.key), value: row.games, inner: row.wins, after: `${num(row.games)} · ${pct(percent(row.wins, row.games))} won`, tip: `${label(row.key)}: ${num(row.games)} games, ${num(row.wins)} won` }));
  return card(title, "", barList(lines));
}

function histogramCard(title: string, note: string, values: readonly number[], step: number): HTMLElement {
  const middle = median(values);
  return card(title, `${note}${middle === null ? "" : ` Median ${num(middle, 1)}.`}`, barChart(histogram(values, step).map((row) => ({ key: row.key, label: `${row.key}: ${num(row.n)} games`, parts: [{ n: row.n, tone: "s0", name: "games" }] }))));
}

export function online(view: View): HTMLElement[] {
  const all = view.data.stats.online;
  const from = rangeStart(view.state.filter.range, view.today);
  const ends = onlineIn(all, from);
  const won = ends.filter((end) => end.end === "won").length;
  const lost = ends.filter((end) => end.end === "lost").length;
  const finished = ends.filter((end) => FINISHED.has(end.end)).length;
  const minutes = ends.flatMap((end) => (end.minutes === null ? [] : [end.minutes]));
  const middle = median(minutes);
  const first = ends.reduce((low, end) => (low === "" || end.day < low ? end.day : low), "");
  const bars: Bar[] = onlineSeries(ends, from || first || view.today, view.today).map((row) => ({
    key: shortDay(row.key),
    label: shortDay(row.key, true),
    parts: [
      { n: row.won, tone: "won", name: "won" },
      { n: row.lost, tone: "lost", name: "lost or resigned" },
      { n: row.open, tone: "s2", name: "not finished" },
    ],
  }));
  const indexed = ends.map((end, index) => ({ end, index }));
  type Row = (typeof indexed)[number];
  const columns: Column<Row>[] = [
    { key: "day", label: "Day", sort: (row) => -row.index, show: (row) => shortDay(row.end.day, true) },
    { key: "scenario", label: "Scenario", sort: (row) => view.scenario(row.end.scenario) },
    { key: "end", label: "End", sort: (row) => row.end.end, show: (row) => h("span", { class: `pill ${row.end.end === "won" ? "won" : FINISHED.has(row.end.end) ? "lost" : "s2"}`, text: `${endWords(row.end.end)}${row.end.cause ? `: ${row.end.cause}` : ""}` }) },
    { key: "difficulty", label: "Difficulty", sort: (row) => row.end.difficulty ?? "" },
    { key: "table", label: "Table", sort: (row) => (row.end.isPublic ? 1 : 0), show: (row) => (row.end.isPublic ? "Public" : "Private") },
    { key: "rounds", label: "Rounds", sort: (row) => row.end.rounds, num: true },
    { key: "minutes", label: "Minutes", sort: (row) => row.end.minutes, num: true },
  ];
  return [
    h(
      "div",
      { class: "tiles" },
      tile("Online games", num(ends.length), `${num(view.data.stats.onlineTotal)} stored in all`),
      tile("Finished", pct(percent(finished, ends.length)), `${num(finished)} won, lost or resigned`),
      tile("Win rate", pct(percent(won, won + lost)), `${num(won)} won, ${num(lost)} lost`),
      tile("Median play time", middle === null ? "—" : `${num(middle)}′`, "minutes from the deal to the end"),
    ),
    card("Online games each day", "The day each dealt game ended. An abandoned game counts on the day of its last move.", barChart(bars, [
      { n: 0, tone: "won", name: "Won" },
      { n: 0, tone: "lost", name: "Lost or resigned" },
      { n: 0, tone: "s2", name: "Not finished" },
    ])),
    h(
      "div",
      { class: "grid" },
      card("How online games ended", "Won or lost as a seat's app said it; the rest as the room saw them. Seat taken over: one player went on alone after the other gave up the seat or was away a week. Ended after a give-up: the other player ended the game instead. Abandoned: no move for 30 days, or a game neither app could report (an app or a table older than the count).", barList(endRows(ends).map((row) => ({ label: row.label, value: row.n, after: `${num(row.n)} · ${pct(percent(row.n, ends.length))}` })), 16)),
      rateCard("By scenario", ends, (end) => end.scenario, view.scenario),
      rateCard("Public or private", ends, (end) => (end.isPublic ? "public" : "private")),
      rateCard("By difficulty", ends, (end) => end.difficulty ?? "not known", (key) => key),
    ),
    h(
      "div",
      { class: "grid" },
      histogramCard("Rounds", "The round a seat's result named.", ends.flatMap((end) => (end.rounds === null ? [] : [end.rounds])), 1),
      histogramCard("Play time", "Minutes from the deal, rounded to five.", minutes, 15),
    ),
    card("Each online game", "Newest first. Won and lost games only name a round.", dataTable(view.state, "online", columns, indexed, { find: (row) => `${view.scenario(row.end.scenario)} ${endWords(row.end.end)} ${row.end.cause ?? ""}`, sort: { key: "day", dir: -1 } })),
  ];
}
