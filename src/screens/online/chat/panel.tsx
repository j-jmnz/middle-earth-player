// The table chat panel (docs/design-system.md, Online play, Table chat): a panel at the right of the table, over the command column, with the other player's lines and the player's own, each under its sender and its time, a field, Send and a note. A long press (or the
// screen reader's Report action) on a line of the other player opens the Report sheet with it picked. The panel holds its own subscriptions, so a line re-renders it and nothing else, and it lies over the canvas without a new scene.
import { useEffect, useRef, type ComponentRef } from "react";
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { ChatLine, ChatStore } from "../../../campaign/online";
import { isPhrase, MAX_CHAT_CHARS, type ChatPhrase } from "../../../campaign/online/protocol";
import { PrimaryButton, TextButton } from "../../kit/chrome";
import { CloseButton } from "../../../ui/buttons";
import { Text, TextInput } from "../../../ui/text";
import { touch, useUiScale } from "../../../ui/ui-scale";
import { useTableTokens } from "../../../ui/use-table-tokens";
import { timeOfDay } from "../when";
import { FreeTextSwitch, PhraseRow, PhrasesOlder } from "./phrases";
import type { Talk } from "./talk";
import { banOf, linesOf, mutedOf, offOf, openOf, useChat } from "./use-chat";
import { banSentence, messageHint, sentAt, lineWords, phraseHint } from "./words";
import { useWords } from "../../../ui/words";

/** The panel's width: a third of the window, at least 260 and at most 380 points; the whole window on a narrow one (a portrait phone). The right inset is added. */
export const panelWidth = (window: number, s: number): number => (window < 560 ? window : Math.min(380 * s, Math.max(260 * s, Math.round(window / 3))));

function Bubble({ line, mine, name, onReport }: { line: ChatLine; mine: boolean; name: string; onReport: (id: number) => void }) {
  const w = useWords();
  const t = useTableTokens();
  const s = useUiScale();
  const time = timeOfDay(line.at);
  // The bubble is as wide as its text, up to 88% of the panel: the cap stands on the outer view, which the panel's column sizes, so a short line never wraps.
  const body = (
    <View style={{ borderRadius: 14 * s, paddingHorizontal: 12 * s, paddingVertical: 8 * s, backgroundColor: t.raised }}>
      <Text selectable className="text-body" style={{ color: t.bone }}>
        {lineWords(line, w)}
      </Text>
    </View>
  );
  // A fixed phrase is no text a player wrote: it has no report, so no long press and no Report action.
  if (isPhrase(line)) {
    return (
      <View testID={`chat-line-${line.id}`} accessible accessibilityLabel={mine ? `${w.onChChatYou}: ${lineWords(line, w)}` : phraseHint(name, lineWords(line, w), w)} style={{ alignItems: mine ? "flex-end" : "flex-start", gap: 2 * s }}>
        <Text className="text-label" style={{ color: t.muted }}>
          {mine ? w.onChChatYou : name}
          <Text testID={`chat-line-${line.id}-time`} className="text-label" style={{ color: t.faint }}>
            {` \u00B7 ${time}`}
          </Text>
        </Text>
        <View style={{ maxWidth: "88%" }}>{body}</View>
      </View>
    );
  }
  return (
    <View testID={`chat-line-${line.id}`} style={{ alignItems: mine ? "flex-end" : "flex-start", gap: 2 * s }}>
      <Text className="text-label" style={{ color: t.muted }}>
        {mine ? w.onChChatYou : name}
        <Text testID={`chat-line-${line.id}-time`} className="text-label" style={{ color: t.faint }}>
          {` \u00B7 ${time}`}
        </Text>
      </Text>
      {mine ? (
        <View style={{ maxWidth: "88%" }}>{body}</View>
      ) : (
        <Pressable accessibilityLabel={`${messageHint(name, w)} ${sentAt(time, w)} ${lineWords(line, w)}`} accessibilityActions={[{ name: "report", label: w.onChReportAction }]} onAccessibilityAction={() => onReport(line.id)} onLongPress={() => onReport(line.id)} delayLongPress={450} style={{ maxWidth: "88%" }}>
          {body}
        </Pressable>
      )}
    </View>
  );
}

export function ChatPanel({ chat, seat, otherName, text, onText, onSend, onReport, problem, talk, onPhrase, onFree }: { chat: ChatStore; seat: number | null; otherName: string; text: string; onText: (text: string) => void; onSend: () => void; onReport: (id: number) => void; problem: string | null; talk: Talk | null; onPhrase: (say: ChatPhrase) => void; onFree: (on: boolean) => void }) {
  const w = useWords();
  const t = useTableTokens();
  const s = useUiScale();
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const open = useChat(chat, openOf);
  const lines = useChat(chat, linesOf);
  const ban = useChat(chat, banOf);
  const muted = useChat(chat, mutedOf);
  const off = useChat(chat, offOf);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  // The hardware Back closes the panel first: it registers after the table's, so it answers first.
  useEffect(() => {
    if (!open) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      chat.close();
      return true;
    });
    return () => subscription.remove();
  }, [open, chat]);

  if (!open) return null;
  const width = Math.min(window.width, panelWidth(window.width, s) + insets.right);
  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} pointerEvents="box-none" style={{ position: "absolute", top: 0, right: 0, bottom: 0, width }}>
      <View testID="chat-panel" style={{ flex: 1, paddingTop: insets.top + 6 * s, paddingBottom: insets.bottom + 8 * s, paddingLeft: 16 * s, paddingRight: insets.right + 16 * s, backgroundColor: t.dusk }}>
        <View className="flex-row items-center justify-between" style={{ minHeight: touch(s, 52) }}>
          <Text accessibilityRole="header" className="font-display text-title" style={{ color: t.bone }}>
            {w.onChChatTitle}
          </Text>
          <View className="flex-row items-center" style={{ gap: 4 * s }}>
            <TextButton testID="chat-mute" label={muted ? w.onChUnmute : w.onChMute} accessibilityLabel={muted ? w.onChUnmuteTable : w.onChMuteTable} tone="accent" onPress={() => chat.setMuted(!muted)} />
            <View accessibilityLabel={w.onChChatClose}>
              <CloseButton testID="chat-close" onPress={() => chat.close()} />
            </View>
          </View>
        </View>
        <ScrollView ref={scroll} testID="chat-lines" style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: "flex-end", gap: 10 * s, paddingVertical: 8 * s }} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
          {off ? <Text className="text-body" style={{ color: t.muted }}>{w.onChChatOff}</Text> : null}
          {!off && lines.length === 0 ? <Text className="text-body" style={{ color: t.muted }}>{w.onChChatEmpty}</Text> : null}
          {lines.map((line) => (
            <Bubble key={line.id} line={line} mine={line.seat === seat} name={otherName} onReport={onReport} />
          ))}
        </ScrollView>
        {talk && !off ? <PhraseRow onSay={onPhrase} enabled={talk.otherReads} /> : null}
        {talk && !off && !talk.otherReads ? <PhrasesOlder name={otherName} /> : null}
        {ban ? (
          <Text testID="chat-banned" accessibilityLiveRegion="polite" className="text-label text-danger">
            {banSentence(ban, undefined, w)}
          </Text>
        ) : (
          <>
            {problem ? (
              <Text testID="chat-problem" accessibilityLiveRegion="polite" className="mb-1 text-label text-danger">
                {problem}
              </Text>
            ) : null}
            <View className="flex-row items-center" style={{ gap: 10 * s }}>
              <TextInput testID="chat-input" editable={talk?.field !== false} value={text} onChangeText={onText} onSubmitEditing={onSend} placeholder={w.onChChatPlaceholder} placeholderTextColor={t.faint} accessibilityLabel={w.onChChatPlaceholder} maxLength={MAX_CHAT_CHARS} returnKeyType="send" blurOnSubmit={false} style={{ flex: 1, minHeight: touch(s, 48), borderRadius: 24 * s, paddingHorizontal: 18 * s, backgroundColor: t.raised, color: t.bone, opacity: talk?.field === false ? 0.55 : 1 }} />
              <PrimaryButton testID="chat-send" label={w.onChChatSend} compact surface="night" disabled={text.trim() === "" || talk?.field === false} onPress={onSend} />
            </View>
            {talk?.isPublic ? (
              <FreeTextSwitch talk={talk} name={otherName} onChange={onFree} />
            ) : (
              <Text className="mt-1 text-label" style={{ color: t.faint }}>
                {w.onChChatNote}
              </Text>
            )}
          </>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}
