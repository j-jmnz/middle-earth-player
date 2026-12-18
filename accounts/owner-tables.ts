// The table views of the owner's statistics page: the Scenarios tab with a scenario's details, and the Heroes, Line-ups, Enemies, Feats and Recent games tabs (owner-tabs.ts). Bundled into
// the page's script (owner-client.generated.ts).
import { csvOf, endThreat, enemyRows, heroRows, median, minutesOf, percent, rateRows, scenarioRows, type RateRow } from "./owner-model.ts";
import { capital, causeLines, lineupName, rateLine, type View } from "./owner-state.ts";
import { barList, card, dataTable, download, h, num, pct, shortDay, tile, type Column } from "./owner-view.ts";

function scenarioDetail(view: View, id: string): HTMLElement {
  const own = view.games.filter((game) => game.scenario === id);
  const wins = own.filter((game) => game.result === "won").length;
  const lost = own.filter((game) => game.result === "lost").length;
  const close = (): void => {
    view.state.scenario = "";
    view.redraw();
  };
  const only = (): void => {
    view.state.filter = { ...view.state.filter, scenario: id };
    view.state.scenario = "";
    view.state.tab = "games";
    view.redraw();
  };
  return h(
    "div",
    { class: "detail" },
    h(
      "div",
      { class: "detail-head" },
      h("h3", { text: view.scenario(id) }),
      h("button", { type: "button", class: "ghost", text: "Show its games", onclick: only }),
      h("button", { type: "button", class: "ghost", text: "Close", onclick: close }),
    ),
    h(
      "div",
      { class: "tiles" },
      tile("Games", num(own.length), `${num(own.filter((game) => game.verified).length)} verified`),
      tile("Win rate", pct(percent(wins, own.length)), `${num(wins)} won`),
      tile("Median rounds", num(median(own.map((game) => game.rounds)), 1)),
      tile("Median minutes", num(median(minutesOf(own)))),
    ),
    h(
      "div",
      { class: "grid" },
      card("By difficulty", "", barList(rateRows(own, (game) => game.difficulty).map((row) => rateLine(row, row.key)))),
      card("How it was lost", `${num(lost)} lost games.`, barList(causeLines(own))),
      card("Heroes", "", barList(heroRows(own).map((row) => rateLine(row, view.hero(row.key))), 10)),
      card("Line-ups", "", barList(rateRows(own, (game) => game.lineups).map((row) => rateLine(row, lineupName(view, row.key))), 8)),
      card("Enemies destroyed", "", barList(enemyRows(own).map((row) => ({ label: row.key, value: row.destroyed, after: `${num(row.destroyed)} in ${num(row.games)} games` })), 10)),
      card("Feats earned", "", barList(rateRows(own, (game) => game.feats).map((row) => ({ label: view.feat(row.key), value: row.games, after: `${num(row.games)} · ${pct(percent(row.games, own.length))}` })), 10)),
    ),
  );
}

export function scenarios(view: View): HTMLElement[] {
  const rows = scenarioRows(view.games);
  const columns: Column<(typeof rows)[number]>[] = [
    { key: "name", label: "Scenario", sort: (row) => view.scenario(row.key) },
    { key: "games", label: "Games", sort: (row) => row.games, num: true, bar: true },
    { key: "wins", label: "Wins", sort: (row) => row.wins, num: true },
    { key: "rate", label: "Win %", sort: (row) => percent(row.wins, row.games), show: (row) => pct(percent(row.wins, row.games)), num: true },
    { key: "rounds", label: "Rounds", sort: (row) => row.rounds, num: true },
    { key: "minutes", label: "Minutes", sort: (row) => row.minutes, num: true },
    { key: "threat", label: "End threat", sort: (row) => row.threat, num: true },
    { key: "cause", label: "Lost most by", sort: (row) => row.cause, show: (row) => (row.cause ? capital(row.cause) : "—") },
    { key: "last", label: "Last played", sort: (row) => row.last, show: (row) => shortDay(row.last, true) },
  ];
  const open = view.state.scenario && rows.some((row) => row.key === view.state.scenario) ? scenarioDetail(view, view.state.scenario) : null;
  return [
    open ?? h("p", { class: "note", text: "Choose a scenario to see its difficulties, losses, heroes, enemies and feats. Rounds, minutes and end threat are medians." }),
    dataTable(
      view.state,
      "scenarios",
      columns,
      rows,
      {
        find: (row) => view.scenario(row.key),
        onRow: (row) => {
          view.state.scenario = view.state.scenario === row.key ? "" : row.key;
          view.redraw();
        },
        selected: (row) => row.key === view.state.scenario,
      },
    ),
  ];
}

export function heroes(view: View): HTMLElement[] {
  const rows = heroRows(view.games);
  const columns: Column<(typeof rows)[number]>[] = [
    { key: "name", label: "Hero", sort: (row) => view.hero(row.key) },
    { key: "games", label: "Games", sort: (row) => row.games, num: true, bar: true },
    { key: "wins", label: "Wins", sort: (row) => row.wins, num: true },
    { key: "rate", label: "Win %", sort: (row) => percent(row.wins, row.games), show: (row) => pct(percent(row.wins, row.games)), num: true },
    { key: "solo", label: "Solo", sort: (row) => row.solo, num: true },
    { key: "two", label: "Two-handed", sort: (row) => row.twoHanded, num: true },
    { key: "scenarios", label: "Scenarios", sort: (row) => row.scenarios, num: true },
    { key: "last", label: "Last played", sort: (row) => row.last, show: (row) => shortDay(row.last, true) },
  ];
  return [h("p", { class: "note", text: "A hero counts once a game, in whichever seat." }), dataTable(view.state, "heroes", columns, rows, { find: (row) => view.hero(row.key) })];
}

export function lineups(view: View): HTMLElement[] {
  const rows = rateRows(view.games, (game) => game.lineups);
  const columns: Column<RateRow>[] = [
    { key: "name", label: "Line-up", sort: (row) => lineupName(view, row.key) },
    { key: "heroes", label: "Heroes", sort: (row) => row.key.split(",").length, num: true },
    { key: "games", label: "Games", sort: (row) => row.games, num: true, bar: true },
    { key: "wins", label: "Wins", sort: (row) => row.wins, num: true },
    { key: "rate", label: "Win %", sort: (row) => percent(row.wins, row.games), show: (row) => pct(percent(row.wins, row.games)), num: true },
  ];
  return [h("p", { class: "note", text: "A seat's heroes. A two-handed game counts once for each seat's line-up." }), dataTable(view.state, "lineups", columns, rows, { find: (row) => lineupName(view, row.key) })];
}

export function enemies(view: View): HTMLElement[] {
  const rows = enemyRows(view.games);
  const columns: Column<(typeof rows)[number]>[] = [
    { key: "name", label: "Enemy", sort: (row) => row.key },
    { key: "destroyed", label: "Destroyed", sort: (row) => row.destroyed, num: true, bar: true },
    { key: "games", label: "Games", sort: (row) => row.games, num: true },
    { key: "each", label: "Per game", sort: (row) => row.destroyed / row.games, show: (row) => num(row.destroyed / row.games, 1), num: true },
  ];
  return [h("p", { class: "note", text: "The enemies the players destroyed, over the games that kept the count." }), dataTable(view.state, "enemies", columns, rows, { find: (row) => row.key })];
}

export function feats(view: View): HTMLElement[] {
  const rows = rateRows(view.games, (game) => game.feats);
  const columns: Column<RateRow>[] = [
    { key: "name", label: "Feat or achievement", sort: (row) => view.feat(row.key) },
    { key: "games", label: "Games", sort: (row) => row.games, num: true, bar: true },
    { key: "share", label: "Share of games", sort: (row) => percent(row.games, view.games.length), show: (row) => pct(percent(row.games, view.games.length)), num: true },
    { key: "rate", label: "Won", sort: (row) => percent(row.wins, row.games), show: (row) => pct(percent(row.wins, row.games)), num: true },
  ];
  return [h("p", { class: "note", text: "The games that earned each feat and printed achievement." }), dataTable(view.state, "feats", columns, rows, { find: (row) => view.feat(row.key) })];
}

export function recent(view: View): HTMLElement[] {
  const { games } = view;
  const indexed = games.map((game, index) => ({ game, index }));
  type Row = (typeof indexed)[number];
  const columns: Column<Row>[] = [
    { key: "day", label: "Day", sort: (row) => -row.index, show: (row) => shortDay(row.game.day, true) },
    { key: "scenario", label: "Scenario", sort: (row) => view.scenario(row.game.scenario) },
    { key: "result", label: "Result", sort: (row) => row.game.result, show: (row) => h("span", { class: `pill ${row.game.result}`, text: row.game.result === "won" ? "Won" : `Lost${row.game.lossCause ? `: ${row.game.lossCause}` : ""}` }) },
    { key: "heroes", label: "Heroes", sort: (row) => row.game.lineups.map((lineup) => lineupName(view, lineup)).join(" | "), show: (row) => row.game.lineups.map((lineup) => lineupName(view, lineup)).join("  |  "), wrap: true },
    { key: "difficulty", label: "Difficulty", sort: (row) => row.game.difficulty },
    { key: "kind", label: "Kind", sort: (row) => row.game.kind, show: (row) => capital(row.game.kind) },
    { key: "rounds", label: "Rounds", sort: (row) => row.game.rounds, num: true },
    { key: "threat", label: "Threat", sort: (row) => endThreat(row.game), show: (row) => row.game.threats.join(" / "), num: true },
    { key: "minutes", label: "Minutes", sort: (row) => row.game.minutes, num: true },
    { key: "score", label: "Score", sort: (row) => row.game.score, num: true },
    { key: "verified", label: "Verified", sort: (row) => (row.game.verified ? 1 : 0), show: (row) => (row.game.verified ? "Yes" : "No") },
  ];
  const stamp = view.today;
  return [
    h(
      "div",
      { class: "toolbar" },
      h("p", { class: "note", text: `${num(games.length)} games match the filter, newest first.` }),
      h("button", { type: "button", class: "ghost", text: "Download CSV", onclick: () => download(`games-${stamp}.csv`, "text/csv", csvOf(games, view.hero, view.scenario)) }),
      h("button", { type: "button", class: "ghost", text: "Download JSON", onclick: () => download(`games-${stamp}.json`, "application/json", JSON.stringify(games, null, 1)) }),
    ),
    dataTable(view.state, "recent", columns, indexed, {
      find: (row) => `${view.scenario(row.game.scenario)} ${row.game.lineups.map((lineup) => lineupName(view, lineup)).join(" ")} ${row.game.difficulty} ${row.game.lossCause ?? ""}`,
      sort: { key: "day", dir: -1 },
    }),
  ];
}

