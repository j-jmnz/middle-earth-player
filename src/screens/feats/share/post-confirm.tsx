// The question before the first post to the Discord server (docs/design-system-feats.md, The share sheet): a preview of the post as Discord shows it (a person's disc, the name, the channel and the
// card the post sends), one line on who sees it, then Post to #feats and Cancel. It stands in the share panel's place, since two modals never stand one over the other on the phone. The words are
// discord-words.ts; this file reads no account. The card is the Post size in the sheet's look: the panel's own drawing when it shows that size, else one drawn here (use-drawn-card.ts).
import { Image } from "expo-image";
import { View } from "react-native";

import type { Look, ShareCard } from "../../../campaign/feats/share/layout.ts";
import { DECORATIVE_ALT } from "../../../ui/decorative";
import { Text } from "../../../ui/text";
import { useTheme } from "../../../ui/theme";
import { useUiScale } from "../../../ui/ui-scale";
import { PaperSheet, PrimaryButton, TextButton } from "../../kit/chrome";
import { usePalette } from "../../kit/palette-hook";
import { CONFIRM_CANCEL, CONFIRM_LINE, CONFIRM_POST, CONFIRM_TITLE, IN_CHANNEL, previewWords } from "./discord-words";
import { LOOK_WORDS, SIZE_WORDS, cardSubject } from "./share-words";
import { useDrawnCard, type Drawn } from "./use-drawn-card";

// The card in the preview, in the Post size's 4:5, and the disc beside the name, in points.
const PICTURE = { width: 128, height: 160 } as const;
const AVATAR = 36;

/** A person's outline on the disc: the app does not know the Discord avatar, so the disc stands in for it. */
function Avatar() {
  const palette = usePalette();
  const line = { borderWidth: 1.5, borderColor: palette.faint };
  return (
    <View className="items-center justify-center overflow-hidden rounded-control" style={{ width: AVATAR, height: AVATAR, backgroundColor: palette.hairline }}>
      <View className="rounded-control" style={{ ...line, width: 12, height: 12, marginTop: 6 }} />
      <View style={{ ...line, width: 22, height: 12, marginTop: 2, borderTopLeftRadius: 11, borderTopRightRadius: 11, borderBottomWidth: 0 }} />
    </View>
  );
}

/** The card the post sends, or a box of its size while it draws and when it could not be drawn: the post goes either way. */
function Picture({ drawn }: { drawn: Drawn }) {
  const palette = usePalette();
  const box = { ...PICTURE, borderRadius: 8, overflow: "hidden" as const, backgroundColor: palette.hairline };
  return (
    <View style={box} importantForAccessibility="no-hide-descendants">
      {drawn.status === "ready" ? <Image testID="share-discord-picture" source={{ uri: drawn.file.uri }} alt={DECORATIVE_ALT} contentFit="cover" style={PICTURE} /> : null}
    </View>
  );
}

/** The Post size drawn here, for a panel that shows the Story size. */
function DrawnPicture({ card, look }: { card: ShareCard; look: Look }) {
  const drawn = useDrawnCard(card, look, "post");
  return <Picture drawn={drawn} />;
}

/** The post as Discord shows it, one element for a screen reader. */
function Preview({ name, card, look, drawn }: { name: string; card: ShareCard; look: Look; drawn: Drawn | null }) {
  const palette = usePalette();
  const s = useUiScale();
  const label = previewWords(name, `the ${LOOK_WORDS[look].toLowerCase()} ${SIZE_WORDS.post.toLowerCase()} card of ${cardSubject(card)}`);
  return (
    <View
      testID="share-discord-preview"
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      className="flex-row items-start"
      style={{ gap: 12 * s, padding: 12 * s, borderRadius: 14, borderWidth: 1, borderColor: palette.hairline, backgroundColor: palette.night }}
    >
      <View importantForAccessibility="no-hide-descendants">
        <Avatar />
      </View>
      <View className="min-w-0 flex-1" importantForAccessibility="no-hide-descendants">
        <View className="flex-row flex-wrap items-end" style={{ columnGap: 6 }}>
          <Text testID="share-discord-name" className="text-body font-semibold text-bone">
            {name}
          </Text>
          <Text className="text-label text-faint">{IN_CHANNEL}</Text>
        </View>
        <View className="mt-2">{drawn ? <Picture drawn={drawn} /> : <DrawnPicture card={card} look={look} />}</View>
      </View>
    </View>
  );
}

/** `drawn` is the panel's own card when it shows the Post size; null draws it here. */
export function PostConfirm({ name, card, look, drawn, onPost, onCancel, maxHeight }: { name: string; card: ShareCard; look: Look; drawn: Drawn | null; onPost: () => void; onCancel: () => void; maxHeight: number }) {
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
      <Preview name={name} card={card} look={look} drawn={drawn} />
      <Text testID="share-discord-line" className={`mt-3 text-body ${night ? "text-muted" : "text-inkMuted"}`}>
        {CONFIRM_LINE}
      </Text>
    </PaperSheet>
  );
}
