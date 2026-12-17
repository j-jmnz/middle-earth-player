// The table chat in the store (docs/architecture.md, Online session, Chat in the app): the lines of one table, the seat's rules and ban state, what the panel and the preview show, and what the seat sends. Apart from the session and
// the snapshot: a line re-renders what reads the chat and nothing else, so the table's canvas records no scene for it. A line is never part of the game, the log or the copy kept on the device. The room is the truth for
// every limit (clean text, rate, ban, blocked seat); this store cleans the text the same way so the panel shows what the room keeps. No React.
import { CHAT_BUFFER, cleanChat, type BanNotice, type ChatEntry, type ChatPhrase, type ChatReport, type ClientMessage, type Seat, type ServerMessage } from "../protocol/index.ts";

/** How long the one-line preview of a new message stays while the panel is closed. */
export const CHAT_PREVIEW_MS = 6_000;

/** A line of the panel: a message, or a fixed phrase (`isPhrase`). */
export type ChatLine = ChatEntry;

/** What the chat panel, the Chat pill and the preview read. A field that did not change keeps its identity. */
export interface ChatSnapshot {
  lines: readonly ChatLine[];
  /** The player accepted the rules sheet (once per account). */
  accepted: boolean;
  /** The chat ban the room names, or null. */
  ban: BanNotice | null;
  /** The other seat's lines that arrived while the panel was closed and the table's chat not muted. */
  unread: number;
  /** The newest of them, for the one-line preview, until `CHAT_PREVIEW_MS` pass or the panel opens. */
  preview: ChatLine | null;
  open: boolean;
  /** This table's chat is muted on this device: its lines are kept, with no dot and no preview. */
  muted: boolean;
  /** Chat is off on this device (Settings, Online play): nothing is read, shown or kept. */
  off: boolean;
  /** Counts up with each report the room took, so the screen can confirm each one once. */
  reported: number;
}

export type ChatSend = "sent" | "empty" | "rules" | "banned" | "down" | "off";
/** What saying a fixed phrase did: it needs no rules and no free-text switch, and a chat ban does not stop it. */
export type PhraseSend = "sent" | "down" | "off";

export interface ChatStore {
  subscribe(listener: () => void): () => void;
  getSnapshot(): ChatSnapshot;
  /** A message of the room that the link hands over (`LinkDeps.onChat`). */
  receive(message: ServerMessage): void;
  /** Sends a line. "rules" means the rules sheet is not accepted yet: nothing went, and the screen shows the sheet. */
  send(text: string): ChatSend;
  /** Sends a fixed phrase as its id (`protocol/phrases.ts`). It is no user text: no rules sheet, no report, and a chat ban does not stop it. */
  phrase(say: ChatPhrase): PhraseSend;
  /** Turns this seat's Free text at this table on or off (a public table's field opens when both seats are on); false when the socket is not open. */
  setFree(on: boolean): boolean;
  /** The player accepts the rules sheet. */
  accept(): void;
  /** Sends a report of the other seat; false when the socket is not open. */
  report(report: ChatReport): boolean;
  /** The player blocks the other seat at the table: the room stops passing its lines. */
  block(publicId: string): void;
  open(): void;
  close(): void;
  setMuted(muted: boolean): void;
  setOff(off: boolean): void;
  stop(): void;
}

export interface ChatDeps {
  /** The seat of this client; null for a spectator, who has no chat. */
  seat: () => Seat | null;
  send: (message: ClientMessage) => boolean;
  setTimer: (ms: number, run: () => void) => () => void;
  /** Whether the room reads fixed phrases (it sent `RoomView.talk`); an older room refuses them, so none is sent. Default: it does. */
  talk?: () => boolean;
  /** Whether Chat is off on this device when the store starts. */
  off?: boolean;
}

const NO_LINES: readonly ChatLine[] = [];

export function createChat(deps: ChatDeps): ChatStore {
  let snapshot: ChatSnapshot = { lines: NO_LINES, accepted: false, ban: null, unread: 0, preview: null, open: false, muted: false, off: deps.off ?? false, reported: 0 };
  const listeners = new Set<() => void>();
  let cancelPreview: (() => void) | null = null;

  function set(patch: Partial<ChatSnapshot>): void {
    const next = { ...snapshot, ...patch };
    if ((Object.keys(next) as (keyof ChatSnapshot)[]).every((key) => next[key] === snapshot[key])) return;
    snapshot = next;
    for (const listener of [...listeners]) listener();
  }

  function clearPreview(): void {
    cancelPreview?.();
    cancelPreview = null;
  }

  function show(line: ChatLine): void {
    clearPreview();
    cancelPreview = deps.setTimer(CHAT_PREVIEW_MS, () => {
      cancelPreview = null;
      set({ preview: null });
    });
    set({ preview: line });
  }

  function take(line: ChatLine): void {
    const last = snapshot.lines.at(-1);
    if (last && line.id <= last.id) return;
    const lines = [...snapshot.lines, line].slice(-CHAT_BUFFER);
    const mine = line.seat === deps.seat();
    if (mine || snapshot.open || snapshot.muted) return set({ lines });
    set({ lines, unread: snapshot.unread + 1 });
    show(line);
  }

  function receive(message: ServerMessage): void {
    if (snapshot.off) return;
    if (message.type === "chat") take(message.message);
    else if (message.type === "chatLog") set({ lines: message.messages.length > 0 ? message.messages : NO_LINES });
    else if (message.type === "chatState") set({ accepted: message.chat.accepted, ban: message.chat.ban });
    else if (message.type === "chatReported") set({ reported: snapshot.reported + 1 });
    else if (message.type === "joined" && message.you.role === "seat" && message.you.chat) set({ accepted: message.you.chat.accepted, ban: message.you.chat.ban });
    else if (message.type === "refused" && message.reason === "chat_rules") set({ accepted: false });
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    getSnapshot: () => snapshot,
    receive,
    send(text) {
      if (snapshot.off) return "off";
      const clean = cleanChat(text);
      if (clean === "") return "empty";
      if (!snapshot.accepted) return "rules";
      if (snapshot.ban) return "banned";
      return deps.send({ type: "chat", text: clean }) ? "sent" : "down";
    },
    phrase(say) {
      if (snapshot.off) return "off";
      return deps.talk?.() !== false && deps.send({ type: "phrase", say }) ? "sent" : "down";
    },
    setFree: (on) => deps.talk?.() !== false && deps.send({ type: "freeText", on }),
    accept() {
      if (deps.send({ type: "chatAccept" })) set({ accepted: true });
    },
    report: (report) => deps.send({ type: "chatReport", report }),
    block: (publicId) => void deps.send({ type: "chatBlock", publicId }),
    open() {
      clearPreview();
      set({ open: true, unread: 0, preview: null });
    },
    close() {
      set({ open: false });
    },
    setMuted(muted) {
      if (muted) clearPreview();
      set(muted ? { muted, unread: 0, preview: null } : { muted });
    },
    setOff(off) {
      if (off) clearPreview();
      set(off ? { off, open: false, unread: 0, preview: null } : { off });
    },
    stop: clearPreview,
  };
}
