// The tab title and the system notification that tell a player a decision came to them while the window is hidden (docs/architecture.md, Online session, The decision cue). Pure over a host, so a test reads it; the web's host
// is decision-notice.canvaskit.ts, the phone's has none (decision-notice.ts). It holds no words: the caller gives the title and the body.

/** What the browser says of the permission to notify, or `unsupported` where the platform has none. */
export type NoticePermission = "granted" | "denied" | "default" | "unsupported";

/** What the core needs of the page. */
export interface NoticeHost {
  /** The window is hidden: a background tab or a minimized window. A window that is visible but not focused is not hidden. */
  hidden(): boolean;
  title(): string;
  setTitle(title: string): void;
  /** Calls `listener` when the window comes back in front. Returns the way to stop. */
  onShown(listener: () => void): () => void;
  permission(): NoticePermission;
  /** Shows a system notification; null when the platform refused it. */
  show(title: string, body: string, tag: string): { close(): void } | null;
}

export interface DecisionNotice {
  /** A decision came to the player. While the window is visible this does nothing: the table's own line says it. While it is hidden the tab's title changes and, when `notify` and the permission is granted, one notification shows. */
  raise(what: { title: string; body: string; notify: boolean }): void;
  /** The player acted, or the window is in front: the title goes back and the notification closes. */
  clear(): void;
  /** The table is left: as `clear`. */
  dispose(): void;
}

// One notification at a time: a new one replaces the last.
export const NOTICE_TAG = "your-decision";

export function createNoticeCore(host: NoticeHost): DecisionNotice {
  let saved: string | null = null;
  let note: { close(): void } | null = null;
  let stop: (() => void) | null = null;
  const clear = (): void => {
    if (saved !== null) host.setTitle(saved);
    saved = null;
    note?.close();
    note = null;
    stop?.();
    stop = null;
  };
  return {
    raise({ title, body, notify }) {
      if (!host.hidden()) return;
      saved ??= host.title();
      host.setTitle(title);
      stop ??= host.onShown(clear);
      if (!notify || host.permission() !== "granted") return;
      note?.close();
      note = host.show(title, body, NOTICE_TAG);
    },
    clear,
    dispose: clear,
  };
}
