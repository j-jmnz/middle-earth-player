// When the statistics module acts (docs/architecture.md, Statistics). Plain numbers in a file with no import, so scripts/checks/privacy-policy.test.ts reads the same constants the policy states.

/** How long after the databases open the first count signal and the first report wait, so neither competes with the first screen. */
export const SIGNAL_DELAY_MS = 8000;

/** The shortest time between two sends of finished games. A flush that comes sooner waits for the next time the app leaves the foreground. */
export const REPORT_INTERVAL_MS = 15 * 60 * 1000;

/** A finished game's report waits this long for its play facts and feats, which are worked out after the game's first paint (session/play-facts.ts), unless the facts are there already. */
export const REPORT_SETTLE_MS = 5 * 60 * 1000;

/** A request that has not answered by then is dropped; the next flush or launch asks again. */
export const REQUEST_TIMEOUT_MS = 15_000;

/** How long after the databases open the sheet may appear, so a sheet of the app's own first launch (the pictures question) is up first. */
export const SHEET_DELAY_MS = 2500;
