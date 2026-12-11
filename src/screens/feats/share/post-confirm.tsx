// The question before the first post to the Discord server (docs/design-system-feats.md, The share sheet): where it goes, the name it shows and what it holds, then Post and Cancel. It stands in the share panel's place,
// since two modals never stand one over the other on the phone. The words are discord-words.ts; this file reads no account.
import { View } from "react-native";

import { Text } from "../../../ui/text";
import { useTheme } from "../../../ui/theme";
import { PaperSheet, PrimaryButton, TextButton } from "../../kit/chrome";
import { CONFIRM_CANCEL, CONFIRM_NOTE, CONFIRM_POST, CONFIRM_TITLE, HOLDS_HEAD, NAME_HEAD, PICTURE_NOTE, WHERE_HEAD } from "./discord-words";

function Fact({ head, words, testID }: { head: string; words: string; testID: string }) {
  const night = useTheme() === "dark";
  return (
    <View className="mt-3" testID={testID} accessible accessibilityLabel={`${head}. ${words}`}>
      <Text className={`text-label ${night ? "text-muted" : "text-inkMuted"}`}>{head}</Text>
      <Text className={`mt-1 text-body ${night ? "text-bone" : "text-ink"}`}>{words}</Text>
    </View>
  );
}

export function PostConfirm({ where, name, holds, onPost, onCancel, maxHeight }: { where: string; name: string; holds: string; onPost: () => void; onCancel: () => void; maxHeight: number }) {
  const night = useTheme() === "dark";
  return (
    <PaperSheet
      title={CONFIRM_TITLE}
      night={night}
      maxHeight={maxHeight}
      footer={
        <View className="mt-3">
          <PrimaryButton testID="share-discord-confirm-post" label={CONFIRM_POST} surface={night ? "night" : "paper"} onPress={onPost} />
          <View className="mt-1 items-center">
            <TextButton testID="share-discord-confirm-cancel" label={CONFIRM_CANCEL} tone={night ? "accent" : "ink"} onPress={onCancel} />
          </View>
        </View>
      }
    >
      <Fact head={WHERE_HEAD} words={where} testID="share-discord-where" />
      <Fact head={NAME_HEAD} words={name} testID="share-discord-name" />
      <Fact head={HOLDS_HEAD} words={holds} testID="share-discord-holds" />
      <Text testID="share-discord-picture" className={`mt-2 text-body ${night ? "text-bone" : "text-ink"}`}>
        {PICTURE_NOTE}
      </Text>
      <Text className={`mt-3 text-label ${night ? "text-muted" : "text-inkMuted"}`}>{CONFIRM_NOTE}</Text>
    </PaperSheet>
  );
}
