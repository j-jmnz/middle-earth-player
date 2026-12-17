// The stats server's origin (docs/architecture.md, Statistics): the one place in src/ that names it. scripts/checks/stats-contained.test.ts holds that.
import { isNewer, parseVersion } from "../../ui/update/offer";

export const STATS_HOST = "https://stats.ringsplayer.app";

/**
 * Whether the stats server exists. While it is false the app shows no trace of statistics: no Community category in Settings, no sheet, no listener, no timer, no request, and no run is queued.
 * The change that fills `stats/wrangler.toml` with the real ids sets it to true.
 */
export const STATS_SERVER_LIVE = true;

/** Whether the stats server counts as live: `seam` (a test's) when given, the constant otherwise. The one gate every part of the module reads. */
export const statsLive = (seam?: boolean): boolean => seam ?? STATS_SERVER_LIVE;

/**
 * Whether `version` is a released build's: a development build runs as 0.0.0 and starts nothing. It reads the version alone, not whether the build checks for updates: the web app never checks
 * (`checksFor`, src/ui/update/offer.canvaskit.ts) and still sends the count signal and the games it was told to share.
 */
export function releasedBuild(version: string): boolean {
  const parsed = parseVersion(version);
  return parsed !== null && isNewer(parsed, [0, 0, 0]);
}
