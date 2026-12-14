// The stats server's origin (docs/architecture.md, Statistics): the one place in src/ that names it. scripts/checks/stats-contained.test.ts holds that.
export const STATS_HOST = "https://stats.ringsplayer.app";

/**
 * Whether the stats server exists. While it is false the app shows no trace of statistics: no Statistics category in Settings, no sheet, no listener, no timer, no request, and no run is queued.
 * The change that fills `stats/wrangler.toml` with the real ids sets it to true.
 */
export const STATS_SERVER_LIVE = false;

/** Whether the stats server counts as live: `seam` (a test's) when given, the constant otherwise. The one gate every part of the module reads. */
export const statsLive = (seam?: boolean): boolean => seam ?? STATS_SERVER_LIVE;
