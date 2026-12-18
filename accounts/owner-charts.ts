// The chart views of the owner's statistics page: the Overview, Devices and Games tabs (owner-tabs.ts). Bundled into the page's script (owner-client.generated.ts).
import type { OwnerGame } from "../stats/owner-types.ts";
import { daySeries, devicesIn, deviceSeries, filterGames, heroRows, histogram, inWindow, median, minutesOf, percent, playersLabel, rangeStart, rateRows, scenarioRows, slotsOf, versionRows, endThreat } from "./owner-model.ts";
import { capital, causeLines, rateLine, toneOf, type View } from "./owner-state.ts";
import { barChart, barList, card, dataTable, h, num, pct, segmented, shortDay, tile, type Bar, type Column } from "./owner-view.ts";

/** "+12% on the day before" for a change, coloured by its sign. */
function change(now: number | null, before: number | null, than: string): [string, string] {
  if (now === null || before === null || before === 0) return ["", ""];
  const delta = Math.round(((now - before) / before) * 100);
  const trend = delta > 0 ? "up" : delta < 0 ? "down" : "";
  return [`${delta >= 0 ? "+" : ""}${delta}% on ${than}`, trend];
}

function gamesChart(view: View, games: readonly OwnerGame[]): HTMLElement {
  const first = games.reduce((low, game) => (low === "" || game.day < low ? game.day : low), "");
  const from = rangeStart(view.state.filter.range, view.today) || first;
  const bars: Bar[] = daySeries(games, from || view.today, view.today).map((row) => ({
    key: shortDay(row.key),
    label: shortDay(row.key, true),
    parts: [
      { n: row.won, tone: "won", name: "won" },
      { n: row.lost, tone: "lost", name: "lost" },
    ],
  }));
  return barChart(bars, [
    { n: 0, tone: "won", name: "Won" },
    { n: 0, tone: "lost", name: "Lost" },
  ]);
}

function devicesChart(view: View, period: string, last?: number): HTMLElement {
  const series = deviceSeries(view.data.stats.counters, period);
  const kept = last === undefined ? series : series.slice(-last);
  const label = (key: string): string => (period === "day" ? shortDay(key) : key);
  const bars: Bar[] = kept.map((slot) => ({ key: label(slot.key), label: period === "day" ? shortDay(slot.key, true) : slot.key, parts: view.apps.map((app) => ({ n: slot.apps[app] ?? 0, tone: toneOf(view.apps, app), name: app })) }));
  return barChart(
    bars,
    view.apps.map((app) => ({ n: 0, tone: toneOf(view.apps, app), name: capital(app) })),
  );
}

export function overview(view: View): HTMLElement[] {
  const { counters } = view.data.stats;
  const ever = deviceSeries(counters, "ever")[0];
  const split = view.apps.map((app) => `${app} ${num(ever?.apps[app] ?? 0)}`).join(" · ");
  // The slots are the read's own day, week and month, not the newest with a counter. Yesterday is the newest whole day; this week and month are still going, so they show the whole one
  // before beside them, not a change. The games of the last seven whole days are set against the seven before them.
  const slots = slotsOf(view.today);
  const yesterday = devicesIn(counters, "day", slots.yesterday);
  const [dayChange, dayTrend] = change(yesterday, devicesIn(counters, "day", slots.dayBefore), "the day before");
  const unranged = filterGames(view.data.stats.games, { ...view.state.filter, range: "all" }, view.today);
  const lastWeek = inWindow(unranged, view.today, 7, 1);
  const [weekChange, weekTrend] = change(lastWeek, inWindow(unranged, view.today, 14, 8), "the 7 days before");
  const { games } = view;
  const wins = games.filter((game) => game.result === "won").length;
  const verified = games.filter((game) => game.verified).length;
  const minutes = median(minutesOf(games));
  const lost = games.filter((game) => game.result === "lost").length;
  return [
    h(
      "div",
      { class: "tiles" },
      tile("Devices ever", num(ever?.total ?? 0), split),
      tile("Devices yesterday", num(yesterday), [dayChange, `${num(devicesIn(counters, "day", view.today))} today so far`].filter(Boolean).join(" · "), dayTrend),
      tile("This week so far", num(devicesIn(counters, "week", slots.week)), `${num(devicesIn(counters, "week", slots.weekBefore))} the whole week before`),
      tile("This month so far", num(devicesIn(counters, "month", slots.month)), `${num(devicesIn(counters, "month", slots.monthBefore))} the whole month before`),
    ),
    h(
      "div",
      { class: "tiles" },
      tile("Games", num(games.length), `${num(view.data.stats.gamesTotal)} stored in all`),
      tile("Win rate", pct(percent(wins, games.length)), `${num(wins)} won, ${num(games.length - wins)} lost`),
      tile("Last 7 whole days", num(lastWeek), weekChange, weekTrend),
      tile("Median play time", minutes === null ? "—" : `${num(minutes)}′`, `minutes · ${pct(percent(verified, games.length))} of games verified`),
    ),
    card("Devices each day", "Each device counts once a day; a device with the count signal off is not counted.", devicesChart(view, "day")),
    card("Games each day", "Wins and losses, for the games the filter keeps.", gamesChart(view, games)),
    h(
      "div",
      { class: "grid" },
      card(
        "Scenarios played most",
        "The darker part of a bar is the wins.",
        barList(scenarioRows(games).map((row) => rateLine(row, view.scenario(row.key))), 8),
      ),
      card(
        "Heroes played most",
        "A hero counts once a game.",
        barList(heroRows(games).map((row) => rateLine(row, view.hero(row.key))), 8),
      ),
      card(
        "How games were lost",
        `${num(lost)} lost games.`,
        barList(causeLines(games)),
      ),
    ),
  ];
}

export function devices(view: View): HTMLElement[] {
  const { state } = view;
  const { counters } = view.data.stats;
  const period = state.period;
  const series = deviceSeries(counters, period);
  const latest = series.at(-1)?.key ?? "";
  const versions = versionRows(counters, period, latest);
  const everVersions = versionRows(counters, "ever", "ever");
  const total = versions.reduce((sum, row) => sum + row.n, 0);
  const columns: Column<(typeof series)[number]>[] = [
    { key: "slot", label: capital(period), sort: (row) => row.key, show: (row) => (period === "day" ? shortDay(row.key, true) : row.key) },
    { key: "total", label: "Devices", sort: (row) => row.total, num: true, bar: true },
    ...view.apps.map((app): Column<(typeof series)[number]> => ({ key: app, label: capital(app), sort: (row) => row.apps[app] ?? 0, num: true })),
  ];
  return [
    h(
      "div",
      { class: "toolbar" },
      segmented(
        "Period",
        [
          ["day", "Days"],
          ["week", "Weeks"],
          ["month", "Months"],
        ],
        period,
        (value) => {
          state.period = value;
          view.redraw();
        },
      ),
    ),
    card(`Devices each ${period}`, "A device counts once in each day, week and month it opens the app. Clearing the app's storage makes it count again as new.", devicesChart(view, period)),
    h(
      "div",
      { class: "grid" },
      card(
        `Versions in use, ${period === "day" ? shortDay(latest, true) : latest}`,
        `${num(total)} devices in the newest ${period}.`,
        barList(versions.map((row) => ({ label: `${capital(row.app)} ${row.version}`, value: row.n, after: `${num(row.n)} · ${pct(percent(row.n, total))}` }))),
      ),
      card(
        "Versions ever",
        "The version a device had when it first sent the signal.",
        barList(everVersions.map((row) => ({ label: `${capital(row.app)} ${row.version}`, value: row.n, after: num(row.n) }))),
      ),
    ),
    card(`Each ${period}`, "", dataTable(state, `devices-${period}`, columns, series, { sort: { key: "slot", dir: -1 } })),
  ];
}

/** A card of the games' win rates by one field, the most games first or in the order `order` gives. */
function rateCard(view: View, title: string, keyOf: (game: OwnerGame) => string, label: (key: string) => string = capital, order?: (a: string, b: string) => number): HTMLElement {
  const rows = rateRows(view.games, keyOf);
  const sorted = order ? [...rows].sort((a, b) => order(a.key, b.key)) : rows;
  return card(title, "", barList(sorted.map((row) => rateLine(row, label(row.key)))));
}

function histogramCard(title: string, note: string, values: readonly number[], step: number): HTMLElement {
  const rows = histogram(values, step);
  const middle = median(values);
  return card(title, `${note}${middle === null ? "" : ` Median ${num(middle, 1)}.`}`, barChart(rows.map((row) => ({ key: row.key, label: `${row.key}: ${num(row.n)} games`, parts: [{ n: row.n, tone: "s0", name: "games" }] }))));
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
// Monday first, as a week is read.
const weekOrder = (a: string, b: string): number => ((WEEKDAYS.indexOf(a) + 6) % 7) - ((WEEKDAYS.indexOf(b) + 6) % 7);

export function gamesTab(view: View): HTMLElement[] {
  const { games } = view;
  return [
    card("Games each day", "Wins and losses, for the games the filter keeps.", gamesChart(view, games)),
    h(
      "div",
      { class: "grid" },
      rateCard(view, "By difficulty", (game) => game.difficulty, (key) => key),
      rateCard(view, "Campaign or standalone", (game) => game.kind),
      rateCard(view, "By players", (game) => String(game.seats), playersLabel),
      rateCard(view, "By decks", (game) => game.decks),
      rateCard(view, "By mode card", (game) => game.modeCard ?? "none"),
      card(
        "How games ended",
        "Wins, then each way to lose.",
        barList(rateRows(games, (game) => (game.result === "won" ? "won" : `lost: ${game.lossCause ?? "not known"}`)).map((row) => ({ label: capital(row.key), value: row.games, after: `${num(row.games)} · ${pct(percent(row.games, games.length))}` }))),
      ),
      rateCard(view, "By weekday (UTC)", (game) => WEEKDAYS[new Date(`${game.day}T00:00:00Z`).getUTCDay()], (key) => key, weekOrder),
      rateCard(view, "Verified", (game) => (game.verified ? "verified" : "sent by the app")),
      rateCard(view, "By engine version", (game) => (game.engine === null ? "not known" : `Engine ${game.engine}`), (key) => key, (a, b) => b.localeCompare(a, undefined, { numeric: true })),
    ),
    h(
      "div",
      { class: "grid" },
      histogramCard("Rounds", "Rounds played.", games.map((game) => game.rounds), 1),
      histogramCard("Play time", "Minutes on the table, rounded to five.", minutesOf(games), 15),
      histogramCard("End threat", "The highest seat's threat at the end.", games.map(endThreat), 5),
      histogramCard("Score", "The score of the games that kept one.", games.flatMap((game) => (game.score === null ? [] : [game.score])), 20),
      histogramCard("Heroes destroyed", "In one game.", games.flatMap((game) => (game.heroesDestroyed === null ? [] : [game.heroesDestroyed])), 1),
    ),
  ];
}
