// The question before the first post to the Discord server (docs/design-system-feats.md, The share sheet): a preview of the post as Discord shows it (a person's disc, the name, the channel and the
// card the post sends), one line on who sees it, then Post to #feats and Cancel. It stands in the share panel's place, since two modals never stand one over the other on the phone. The words are
// discord-words.ts; this file reads no account. The card is post-preview.ts's: the panel's own drawing when it is the post's card, else one drawn here (use-drawn-card.ts).
import { Image } from "expo-image";
import { View } from "react-native";

import { CARD_SIZES } from "../../../campaign/feats/share/layout.ts";
import { DECORATIVE_ALT } from "../../../ui/decorative";
import { ITEM_RADIUS } from "../../../ui/radius";
import { sunkSurface } from "../../../ui/surfaces";
import { Text } from "../../../ui/text";
import { useTheme } from "../../../ui/theme";
import { useTableTokens } from "../../../ui/use-table-tokens";
import { useUiScale } from "../../../ui/ui-scale";
import { useWords } from "../../../ui/words";
import { PaperSheet, PrimaryButton, TextButton } from "../../kit/chrome";
import { usePalette } from "../../kit/palette-hook";
import { CHANNEL, SERVER_NAME, previewWords } from "./discord-words";
import { POST_SIZE, type PostPreview } from "./post-preview";
import { cardWords } from "./share-words";
import { useDrawnCard, type Drawn } from "./use-drawn-card";

// The card's width in points at Medium; its height keeps the Post size's 4:5. The disc beside the name, and the card's corner, which is the panel's.
const PICTURE_WIDTH = 128;
const PICTURE_HEIGHT = Math.round((PICTURE_WIDTH * CARD_SIZES[POST_SIZE].height) / CARD_SIZES[POST_SIZE].width);
const AVATAR = 36;
const CARD_CORNER = 4;

/** A person's outline on the disc: the app does not know the Discord avatar, so the disc stands in for it. The disc is the ground on Dark and the lit paper on Light, so it stands out from the tonal box. */
function Avatar() {
  const palette = usePalette();
  const night = useTheme() !== "light";
  const s = useUiScale();
  const line = { borderWidth: 1.5, borderColor: palette.faint };
  const head = 12 * s;
  const body = { width: 22 * s, height: 12 * s };
  return (
    <View className="items-center justify-center overflow-hidden rounded-control" style={{ width: AVATAR * s, height: AVATAR * s, backgroundColor: night ? palette.night : palette.raisedTop }}>
      <View className="rounded-control" style={{ ...line, width: head, height: head, marginTop: 6 * s }} />
      <View style={{ ...line, ...body, marginTop: 2 * s, borderTopLeftRadius: body.width / 2, borderTopRightRadius: body.width / 2, borderBottomWidth: 0 }} />
    </View>
  );
}

/** The card the post sends, or a quiet box of its size that says it is drawing or could not be drawn, as the panel's does: the post goes either way. */
function Picture({ drawn }: { drawn: Drawn }) {
  const w = useWords();
  const palette = usePalette();
  const night = useTheme() !== "light";
  const s = useUiScale();
  const size = { width: PICTURE_WIDTH * s, height: PICTURE_HEIGHT * s };
  const box = { ...size, borderRadius: CARD_CORNER * s, overflow: "hidden" as const, backgroundColor: night ? palette.hairline : palette.paperPressed };
  return (
    <View style={box} importantForAccessibility="no-hide-descendants">
      {drawn.status === "ready" ? (
        <Image testID="share-discord-picture" source={{ uri: drawn.file.uri }} alt={DECORATIVE_ALT} contentFit="cover" style={size} />
      ) : (
        <View className="flex-1 items-center justify-center" style={{ padding: 8 * s }}>
          <Text testID={drawn.status === "error" ? "share-discord-error" : "share-discord-drawing"} className={`text-center text-label ${night ? "text-muted" : "text-ink"}`}>
            {drawn.status === "error" ? w.ftPreviewFailed : w.ftDrawing}
          </Text>
        </View>
      )}
    </View>
  );
}

/** The post as Discord shows it, one element for a screen reader. Its fill is the tonal one, so it stands apart from the sheet with no edge. */
function Preview({ name, preview, drawn }: { name: string; preview: PostPreview; drawn: Drawn }) {
  const w = useWords();
  const s = useUiScale();
  const t = useTableTokens();
  const label = previewWords(name, cardWords(preview.card, preview.look, POST_SIZE, w), drawn.status, w);
  return (
    <View
      testID="share-discord-preview"
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      className="flex-row items-start"
      style={{ ...sunkSurface(t), gap: 12 * s, padding: 12 * s, borderRadius: ITEM_RADIUS * s }}
    >
      <View importantForAccessibility="no-hide-descendants">
        <Avatar />
      </View>
      <View className="min-w-0 flex-1" importantForAccessibility="no-hide-descendants">
        <View className="flex-row flex-wrap items-end" style={{ columnGap: 6 * s }}>
          <Text testID="share-discord-name" className="text-body font-semibold text-bone">
            {name}
          </Text>
          <Text className="text-label text-faint">{w.ftInChannel({ channel: CHANNEL })}</Text>
        </View>
        <View className="mt-2">
          <Picture drawn={drawn} />
        </View>
      </View>
    </View>
  );
}

/** The Post size drawn here, for a panel whose drawing is another card. */
function DrawnPreview({ name, preview }: { name: string; preview: PostPreview }) {
  const drawn = useDrawnCard(preview.card, preview.look, POST_SIZE);
  return <Preview name={name} preview={preview} drawn={drawn} />;
}

export function PostConfirm({ name, preview, onPost, onCancel, maxHeight }: { name: string; preview: PostPreview; onPost: () => void; onCancel: () => void; maxHeight: number }) {
  const w = useWords();
  const night = useTheme() !== "light";
  return (
    <PaperSheet
      title={w.ftConfirmTitle({ channel: CHANNEL })}
      night={night}
      maxHeight={maxHeight}
      footer={
        <View className="mt-3">
          <PrimaryButton testID="share-discord-confirm-post" label={w.ftConfirmPost({ channel: CHANNEL })} surface={night ? "night" : "paper"} onPress={onPost} />
          <View className="mt-1 items-center">
            <TextButton testID="share-discord-confirm-cancel" label={w.dockCancel} tone={night ? "accent" : "ink"} onPress={onCancel} />
          </View>
        </View>
      }
    >
      {preview.drawn ? <Preview name={name} preview={preview} drawn={preview.drawn} /> : <DrawnPreview name={name} preview={preview} />}
      <Text testID="share-discord-line" className={`mt-3 text-body ${night ? "text-muted" : "text-inkMuted"}`}>
        {w.ftConfirmLine({ server: SERVER_NAME })}
      </Text>
    </PaperSheet>
  );
}
