// The state of the owner's statistics page and what every view reads (owner-charts.ts, owner-tables.ts): the data, the filter, the games it keeps and the names of the ids. Bundled into the
// page's script (owner-client.generated.ts).
import type { OwnerGame, OwnerStats } from "../stats/owner-types.ts";
import { appsOf, filterGames, percent, rateRows, type OwnerFilter, type RateRow } from "./owner-model.ts";
import { num, pct, type Line, type TableState } from "./owner-view.ts";

/** What the page reads: the stats Worker's read and the names of the ids it holds (routes-owner.ts). */
export interface OwnerData {
  stats: OwnerStats;
  names: { heroes: Record<string, string>; scenarios: Record<string, string>; feats: Record<string, string> };
}

export interface PageState extends TableState {
  tab: string;
  filter: OwnerFilter;
  period: string;
  /** The scenario whose details are open on the Scenarios tab, or "". */
  scenario: string;
}

export const TABS: readonly [id: string, label: string][] = [
  ["overview", "Overview"],
  ["devices", "Devices"],
  ["games", "Games"],
  ["scenarios", "Scenarios"],
  ["heroes", "Heroes"],
  ["lineups", "Line-ups"],
  ["enemies", "Enemies"],
  ["feats", "Feats"],
  ["recent", "Recent games"],
  ["online", "Online"],
];

export const PERIODS = ["day", "week", "month"] as const;

export const NO_FILTER: OwnerFilter = { range: "all", scenario: "", kind: "", difficulty: "", seats: "", result: "", verified: false };

/** What every view reads: the data, the state, the games the filter keeps and the names. */
export interface View {
  data: OwnerData;
  state: PageState;
  games: OwnerGame[];
  /** The UTC day of the read. */
  today: string;
  apps: string[];
  hero: (code: string) => string;
  scenario: (id: string) => string;
  feat: (id: string) => string;
  redraw: () => void;
}

export function viewOf(data: OwnerData, state: PageState, redraw: () => void): View {
  const today = new Date(data.stats.readAt).toISOString().slice(0, 10);
  return {
    data,
    state,
    games: filterGames(data.stats.games, state.filter, today),
    today,
    apps: appsOf(data.stats.counters),
    hero: (code) => data.names.heroes[code] ?? code,
    scenario: (id) => data.names.scenarios[id] ?? id,
    feat: (id) => data.names.feats[id] ?? id,
    redraw,
  };
}

/** The kind of app's colour, by its place in the sorted list. */
export function toneOf(apps: readonly string[], app: string): string {
  return `s${Math.max(0, apps.indexOf(app)) % 6}`;
}

export function capital(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** A row of games as a bar with its wins darker inside it. */
export function rateLine(row: RateRow, label: string): Line {
  return { label, value: row.games, inner: row.wins, after: `${num(row.games)} · ${pct(percent(row.wins, row.games))} won`, tip: `${label}: ${num(row.games)} games, ${num(row.wins)} won` };
}

/** The lost games by cause, each as a share of them. */
export function causeLines(games: readonly OwnerGame[]): Line[] {
  const lost = games.filter((game) => game.result === "lost");
  return rateRows(lost, (game) => game.lossCause ?? "not known").map((row) => ({ label: capital(row.key), value: row.games, after: `${num(row.games)} · ${pct(percent(row.games, lost.length))}` }));
}

/** A seat's heroes by name. */
export function lineupName(view: View, lineup: string): string {
  return lineup.split(",").map(view.hero).join(" · ");
}
