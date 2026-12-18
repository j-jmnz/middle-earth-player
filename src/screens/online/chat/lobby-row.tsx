// The Chat button of the waiting room (docs/design-system.md, Online play, Table chat): the two players may write before the deal. It opens the panel (chat/panel.tsx), which the waiting room lays over the screen; new messages show as the blue count badge beside it. Nothing for a
// spectator, while the second seat is empty or while chat is off on this device.
import { View } from "react-native";

import { SecondaryButton } from "../../kit/chrome";
import { Text } from "../../../ui/text";
import { useTableTokens } from "../../../ui/use-table-tokens";
import { useChatKit } from "./host";
import { unreadOf, useChat } from "./use-chat";
import { UnreadBadge } from "./pill";
import { chatPillHint, unreadWords } from "./words";
import { useWords } from "../../../ui/words";

export function LobbyChatRow({ ready }: { ready: boolean }) {
  const kit = useChatKit();
  if (!kit || !kit.visible || !ready) return null;
  return <Row chat={kit.chat} />;
}

function Row({ chat }: { chat: NonNullable<ReturnType<typeof useChatKit>>["chat"] }) {
  const w = useWords();
  const unread = useChat(chat, unreadOf);
  const t = useTableTokens();
  return (
    <View className="mt-3 flex-row items-center gap-3" testID="online-chat-row">
      <SecondaryButton testID="online-chat-open" label={w.onChChatPill} accessibilityLabel={chatPillHint(unread)} onPress={() => chat.open()} />
      {unread > 0 ? (
        <View className="flex-row items-center gap-2">
          <UnreadBadge unread={unread} testID="online-chat-badge" />
          <Text testID="online-chat-unread" className="text-label font-semibold" style={{ color: t.spiritInk }}>
            {unreadWords(unread, w)}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
