// The random key a run gets when it is written (user.db `runs.report_key`, drizzle/0016): 16 random bytes as 32 lowercase hex characters, from the platform's secure source. The web app and the desktop app have `crypto`; the phone's
// is report-key.native.ts. The key is made from nothing of the game, so the statistics row built from it names no run id, deal seed or time (docs/architecture.md, Statistics).
import { hex } from "../../../stats/run-hash.ts";

/** A new report key. Throws when the device has no secure random source: the run is then written with no key and gives no report. */
export function newReportKey(): string {
  if (typeof crypto === "undefined" || typeof crypto.getRandomValues !== "function") throw new Error("This device has no secure random source");
  return hex(crypto.getRandomValues(new Uint8Array(16)));
}
