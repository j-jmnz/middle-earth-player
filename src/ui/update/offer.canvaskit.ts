// The release offer on the web and the desktop: the phone's offer.ts (metro.config.js serves this file in its place on the web platform only, and it imports the phone's by its
// own name), except that the web app's build never checks (src/ui/web/release-checks.ts). The check (src/screens/update/check.ts) reads `checksFor`, the ribbon and Settings read
// `offerOf`, and Settings reads `checksFor` for Check now, so these two answers are the whole gate. The desktop build and the browser dev build get the phone's answers. Every
// other export is the phone's own, listed here (offer.canvaskit.test.ts fails when the phone's file gains one this file lacks).
import { checksFor as phoneChecksFor, manualLine as phoneManualLine, offerOf as phoneOfferOf, type ManualCheck, type StoredUpdate } from "./offer";
import { releaseChecksOffered } from "../web/release-checks.ts";
import type { Words } from "../words";

export {
  CHECK_INTERVAL_MS,
  checkDue,
  EMPTY_UPDATE,
  isNewer,
  LATEST_RELEASE_PAGE,
  LATEST_RELEASE_URL,
  offerLinkHint,
  offerDetail,
  offerLinkLabel,
  offerTitle,
  parseLatestRelease,
  parseStoredUpdate,
  parseVersion,
  RELEASE_REPOSITORY,
  releasedLine,
  releasePageUrl,
  RELEASES_PAGE,
  ribbonShows,
  updateStore,
} from "./offer";
export type { ManualCheck, Release, StoredUpdate, UpdateState, Version } from "./offer";

/** Whether this build checks at all: the phone's rule, and never in the web app. */
export function checksFor(current: string): boolean {
  return releaseChecksOffered() && phoneChecksFor(current);
}

/** The newer version to offer, or null: none in the web app, otherwise the phone's rule. */
export function offerOf(stored: StoredUpdate, current: string, enabled: boolean): string | null {
  return releaseChecksOffered() ? phoneOfferOf(stored, current, enabled) : null;
}

/** The line under Check now: the phone's, but none in the web app, whose Settings has no check to explain (the phone's line says a development build is no release). */
export function manualLine(manual: ManualCheck, offer: string | null, checks: boolean, w?: Words): string | null {
  return releaseChecksOffered() ? phoneManualLine(manual, offer, checks, w) : null;
}
