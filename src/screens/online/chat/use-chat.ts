// One field of a table's chat, read with `useSyncExternalStore` (docs/architecture.md, Online session, Chat in the app). `pick` is a module-level function that returns a primitive or a value the chat keeps by reference, so
// the screen re-renders only when its field changes and a line wakes nothing else.
import { useSyncExternalStore } from "react";

import type { ChatSnapshot, ChatStore } from "../../../campaign/online";

export function useChat<T>(chat: ChatStore, pick: (snapshot: ChatSnapshot) => T): T {
  return useSyncExternalStore(chat.subscribe, () => pick(chat.getSnapshot()));
}

export const linesOf = (snapshot: ChatSnapshot) => snapshot.lines;
export const unreadOf = (snapshot: ChatSnapshot) => snapshot.unread;
export const previewOf = (snapshot: ChatSnapshot) => snapshot.preview;
export const openOf = (snapshot: ChatSnapshot) => snapshot.open;
export const mutedOf = (snapshot: ChatSnapshot) => snapshot.muted;
export const offOf = (snapshot: ChatSnapshot) => snapshot.off;
export const banOf = (snapshot: ChatSnapshot) => snapshot.ban;
export const reportedOf = (snapshot: ChatSnapshot) => snapshot.reported;
