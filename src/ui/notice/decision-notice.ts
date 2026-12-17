// The phone's side of the decision notice (src/ui/notice/decision-notice-core.ts): none. A phone has its haptic tick and its sound, and no tab to retitle; a system notification is the web's and the desktop's only
// (decision-notice.canvaskit.ts, which metro.config.js serves in its place on the web platform).
import type { DecisionNotice, NoticePermission } from "./decision-notice-core.ts";

export type { DecisionNotice, NoticePermission } from "./decision-notice-core.ts";

const NONE: DecisionNotice = { raise: () => undefined, clear: () => undefined, dispose: () => undefined };

/** The notice of one table: this platform has none. */
export function createDecisionNotice(): DecisionNotice {
  return NONE;
}

/** Asks the platform to allow notifications: a phone has no such permission. */
export function askNoticePermission(): Promise<NoticePermission> {
  return Promise.resolve("unsupported");
}
