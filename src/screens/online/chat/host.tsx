// The chat of one table, as one provider (docs/architecture.md, Online session, Chat in the app): it holds the draft, the rules sheet and the Report sheet, hands the pieces to the table (the Chat pill, the panel and the preview) and a
// name sheet (Report) through a context, and reads the device's Table chat switch. A spectator has no chat, so the kit is null for one and nothing draws. Everything that changes a number is the room's: this only sends text.
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useStore } from "zustand";

import type { ChatStore, OnlineStore, Presence } from "../../../campaign/online";
import type { ChatPhrase } from "../../../campaign/online/protocol";
import { tableSettings } from "../../../ui/table-settings";
import { useOnlineAccount } from "../use-account";
import { presenceOfSnapshot, roomOf, seatOfSnapshot, useStoreValue, watchingOf } from "../use-store-value";
import { ChatPanel } from "./panel";
import { talkOf, type Talk } from "./talk";
import { ChatPreview } from "./pill";
import { ReportSheet } from "./report-sheet";
import { RulesSheet } from "./rules-sheet";
import { useWords } from "../../../ui/words";

/** What the chat gives the screens below it: the chat, the other player (null while the seat is empty) and the way to open the Report sheet. */
export type ChatKit = {
  chat: ChatStore;
  seat: number | null;
  other: { publicId: string; name: string } | null;
  /** Opens the Report sheet, with `ids` picked. */
  report: (ids?: readonly number[]) => void;
  /** The text in the panel's field, what changes it, what Send does, and the line under the field when a send did not go. */
  draft: string;
  setDraft: (text: string) => void;
  send: () => void;
  problem: string | null;
  /** What the table says without typing (the room's `talk`), or null for a room that does not read phrases and for a spectator. */
  talk: Talk | null;
  /** Says a fixed phrase: no rules sheet, no report, and a chat ban does not stop it. */
  say: (say: ChatPhrase) => void;
  /** Turns Free text at this table on or off. */
  setFree: (on: boolean) => void;
  /** The Chat pill, the preview and the panel show: not for a spectator, and not while chat is off on this device. */
  visible: boolean;
};

const ChatContext = createContext<ChatKit | null>(null);

/** The chat of the table in scope, or null (a spectator, or a screen outside a table). */
export const useChatKit = (): ChatKit | null => useContext(ChatContext);

const otherOf = (presence: readonly Presence[], seat: number | null): { publicId: string; name: string } | null => {
  const one = presence.find((each) => each.seat !== seat);
  return one ? { publicId: one.publicId, name: one.displayName } : null;
};

export function ChatProvider({ store, children }: { store: OnlineStore; children: ReactNode }) {
  const w = useWords();
  const { io } = useOnlineAccount();
  const seat = useStoreValue(store, seatOfSnapshot);
  const watching = useStoreValue(store, watchingOf);
  const presence = useStoreValue(store, presenceOfSnapshot);
  const room = useStoreValue(store, roomOf);
  const chatOff = useStore(tableSettings, (state) => state.settings.chatOff);
  const [reporting, setReporting] = useState<readonly number[] | null>(null);
  const [rules, setRules] = useState(false);
  const [draft, setDraft] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const chat = store.chat;
  const other = otherOf(presence, seat);

  useEffect(() => {
    chat.setOff(chatOff);
  }, [chat, chatOff]);

  function send(text: string): void {
    const result = chat.send(text);
    if (result === "sent") {
      setDraft("");
      setProblem(null);
    } else if (result === "rules") setRules(true);
    else if (result === "down") setProblem(w.onChChatDown);
  }
  const kit: ChatKit | null = watching ? null : { chat, seat, other, report: (ids) => setReporting(ids ?? []), draft, setDraft, send: () => send(draft), problem, talk: talkOf(room, seat), say: (say) => void chat.phrase(say), setFree: (on) => void chat.setFree(on), visible: !chatOff };
  function accept(): void {
    chat.accept();
    setRules(false);
    send(draft);
  }

  return (
    <ChatContext.Provider value={kit}>
      {children}
      {kit ? <RulesSheet open={rules} onAccept={accept} onLater={() => setRules(false)} /> : null}
      {kit && other && reporting !== null ? <ReportSheet key={reporting.join(",")} visible chat={chat} seat={seat} name={other.name} publicId={other.publicId} initial={reporting} io={io} onClose={() => setReporting(null)} /> : null}
    </ChatContext.Provider>
  );
}

/** The panel of the table in scope, laid over the table. (The preview of a new line is `ChatPreviewHere`: it stands in the dock.) Nothing for a spectator or while chat is off on this device. */
export function ChatLayer() {
  const kit = useChatKit();
  if (!kit || !kit.visible) return null;
  const name = kit.other?.name ?? "";
  return (
    <>
      <ChatPanel chat={kit.chat} seat={kit.seat} otherName={name} text={kit.draft} onText={kit.setDraft} onSend={kit.send} onReport={(id) => kit.report([id])} problem={kit.problem} talk={kit.talk} onPhrase={kit.say} onFree={kit.setFree} />
    </>
  );
}

/** The preview of a new line, for the head of the dock's words; null for a spectator, while chat is off on this device or while New message preview is off (the pill's badge still counts). */
export function ChatPreviewHere() {
  const kit = useChatKit();
  const previewOn = useStore(tableSettings, (state) => state.settings.chatPreview);
  if (!kit || !kit.visible || !previewOn) return null;
  return <ChatPreview chat={kit.chat} name={kit.other?.name ?? ""} />;
}
