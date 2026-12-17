// The web's and the desktop's decision notice (src/ui/notice/decision-notice-core.ts; metro.config.js serves this file in place of decision-notice.ts on the web platform only): the page's title and the Notification API.
// The permission is asked only when the player turns the switch on (Settings, Online play); a table never asks.
import { createNoticeCore, type DecisionNotice, type NoticeHost, type NoticePermission } from "./decision-notice-core.ts";

export type { DecisionNotice, NoticePermission } from "./decision-notice-core.ts";

const supported = (): boolean => typeof Notification !== "undefined";

function permissionNow(): NoticePermission {
  return supported() ? Notification.permission : "unsupported";
}

// A page may refuse to build a notification (an insecure origin, a browser that wants a service worker); the table goes on without it.
function shown(title: string, body: string, tag: string): { close(): void } | null {
  try {
    const made = new Notification(title, { body, tag, silent: true });
    return { close: () => made.close() };
  } catch {
    return null;
  }
}

const browser: NoticeHost = {
  hidden: () => document.visibilityState === "hidden",
  title: () => document.title,
  setTitle: (title) => {
    document.title = title;
  },
  onShown: (listener) => {
    const hear = (): void => {
      if (document.visibilityState === "visible") listener();
    };
    document.addEventListener("visibilitychange", hear);
    return () => document.removeEventListener("visibilitychange", hear);
  },
  permission: permissionNow,
  show: shown,
};

/** The notice of one table. */
export function createDecisionNotice(): DecisionNotice {
  return createNoticeCore(browser);
}

async function requested(): Promise<NoticePermission> {
  try {
    return await Notification.requestPermission();
  } catch {
    return "denied";
  }
}

/** Asks the browser to allow notifications, when the player turned the switch on. A permission already given or refused is returned as it is. */
export function askNoticePermission(): Promise<NoticePermission> {
  const now = permissionNow();
  return now === "default" ? requested() : Promise.resolve(now);
}
