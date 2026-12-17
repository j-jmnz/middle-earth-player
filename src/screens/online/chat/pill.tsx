// The Chat pill beside the table's menu button and the one-line preview of a new message (docs/design-system.md, Online play, Table chat). The pill carries a badge with the count of new messages while lines wait unread (9+ past nine), at its top right corner, with the pill's word lit in the blue; the preview stands at the top of the
// command column for a few seconds and opens the panel when tapped. Neither reads the table: a line wakes these two and nothing else, and they are views over the canvas, so a line records no Skia scene.
import { Pressable, View } from "react-native";

import type { ChatStore } from "../../../campaign/online";
import { CHAT_PILL as PILL_WIDTH } from "../../../play/chrome/top-bar-layout";
import { CONTROL_RADIUS } from "../../../ui/radius";
import { glassSurface } from "../../../ui/surfaces";
import { Text } from "../../../ui/text";
import { touch, useUiScale } from "../../../ui/ui-scale";
import { useTableTokens } from "../../../ui/use-table-tokens";
import { mutedOf, previewOf, unreadOf, useChat } from "./use-chat";
import { chatPillHint, lineWords, unreadBadge } from "./words";
import { useWords } from "../../../ui/words";

/** The count of new messages on the blue, ringed in the night so it reads over the table and the glass: the Chat pill's corner and the waiting room's Chat button. */
export function UnreadBadge({ unread, testID }: { unread: number; testID: string }) {
  const w = useWords();
  const t = useTableTokens();
  const s = useUiScale();
  return (
    <View testID={testID} style={{ minWidth: 20 * s, height: 20 * s, borderRadius: 10 * s, paddingHorizontal: 5 * s, alignItems: "center", justifyContent: "center", backgroundColor: t.spiritInk, borderWidth: 2 * s, borderColor: t.night }}>
      <Text testID={`${testID}-count`} className="font-semibold" style={{ color: t.night, fontSize: 12 * s, lineHeight: 14 * s }}>
        {unreadBadge(unread, w)}
      </Text>
    </View>
  );
}

export function ChatPill({ chat }: { chat: ChatStore }) {
  const w = useWords();
  const t = useTableTokens();
  const s = useUiScale();
  const unread = useChat(chat, unreadOf);
  const muted = useChat(chat, mutedOf);
  const lit = unread > 0 && !muted;
  return (
    <Pressable testID="chat-pill" collapsable={false} accessibilityRole="button" accessibilityLabel={chatPillHint(unread, muted, w)} onPress={() => chat.open()}>
      {({ pressed }) => (
        <View style={{ width: PILL_WIDTH * s, height: touch(s, 44), borderRadius: CONTROL_RADIUS, alignItems: "center", justifyContent: "center", ...glassSurface(pressed, t) }}>
          <Text className={lit ? "text-label font-semibold" : "text-label"} style={{ color: lit ? t.spiritInk : t.bone }}>
            {muted ? w.onChChatPillMuted : w.onChChatPill}
          </Text>
          {lit ? (
            <View pointerEvents="none" style={{ position: "absolute", top: -6 * s, right: -6 * s }}>
              <UnreadBadge unread={unread} testID="chat-pill-dot" />
            </View>
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

/** The newest unread line of the other player, one line, for `CHAT_PREVIEW_MS`. `name` is the sender's name. It stands at the head of the dock's words, in the command column's own layout, so it never lies over a pile or the readout. */
export function ChatPreview({ chat, name }: { chat: ChatStore; name: string }) {
  const t = useTableTokens();
  const s = useUiScale();
  const w = useWords();
  const line = useChat(chat, previewOf);
  if (!line) return null;
  return (
    <View pointerEvents="box-none" style={{ marginBottom: 6 * s }}>
      <Pressable testID="chat-preview" accessibilityRole="button" accessibilityLabel={`${name}: ${lineWords(line, w)}`} accessibilityLiveRegion="polite" onPress={() => chat.open()} style={{ borderRadius: 12 * s, paddingHorizontal: 12 * s, paddingVertical: 8 * s, backgroundColor: t.dusk }}>
        <Text numberOfLines={1} className="text-label" style={{ color: t.muted }}>
          <Text className="text-label font-semibold" style={{ color: t.spiritInk }}>
            {`${name} `}
          </Text>
          {lineWords(line, w)}
        </Text>
      </Pressable>
    </View>
  );
}
