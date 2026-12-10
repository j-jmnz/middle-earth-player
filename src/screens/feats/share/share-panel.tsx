// The share sheet's content (docs/design-system-feats.md, The share sheet): the card drawn small, a Size and a Look choice, a switch that leaves out the game's rows (shown only when the card has them), and Share picture,
// Copy text and Done. The card is drawn after the sheet opens (use-drawn-card.ts); the picture and the text are made on the device and go nowhere but the system share sheet, the clipboard or a download the player chose (PRIVACY.md).
// One haptic plays when a hand-off is accepted, and nothing moves.
import { Image } from "expo-image";
import { useState, type ReactNode } from "react";
import { useWindowDimensions, View } from "react-native";

import { CARD_SIZES } from "../../../campaign/feats/share/layout.ts";
import type { Look, SizeName } from "../../../campaign/feats/share/layout.ts";
import { shareText } from "../../../campaign/feats/share/text.ts";
import type { ShareFields } from "../../../campaign/feats/share/fields.ts";
import { announce } from "../../../ui/announce";
import { DECORATIVE_ALT } from "../../../ui/decorative";
import { tickSent } from "../../../ui/haptics";
import { Segmented } from "../../../ui/segmented";
import { Text } from "../../../ui/text";
import { useTheme } from "../../../ui/theme";
import { useUiScale } from "../../../ui/ui-scale";
import { PaperSheet, PrimaryButton, SettingSwitch, TextButton } from "../../kit/chrome";
import { usePalette } from "../../kit/palette-hook";
import { copyText } from "../../table/clipboard";
import { withoutGame } from "./share-fields";
import { sendPicture } from "./send-picture";
import {
  COPY_TEXT,
  DONE,
  DRAWING,
  DRAW_FAILED,
  LOOK_HEAD,
  LOOK_OPTIONS,
  LOOK_WORDS,
  OUTCOME_WORDS,
  ROWS_DETAIL,
  ROWS_LABEL,
  SHARE_PICTURE,
  SIZE_HEAD,
  SIZE_OPTIONS,
  SIZE_WORDS,
  lookOf,
  shareTitle,
  sizeOf,
  type Outcome,
} from "./share-words";
import { useDrawnCard, type Drawn } from "./use-drawn-card";

// The preview's height as a share of the window's, so the choices and the buttons stay in view.
const PREVIEW_SHARE = 0.34;

async function copyShareText(text: string): Promise<Outcome> {
  return (await copyText(text)) ? "text" : "failed";
}

/** The card drawn small, in its own proportions; a quiet box of the same shape stands in while it draws, and says so when it could not. */
function Preview({ fields, look, size, drawn }: { fields: ShareFields; look: Look; size: SizeName; drawn: Drawn }) {
  const { height } = useWindowDimensions();
  const s = useUiScale();
  const night = useTheme() === "dark";
  const palette = usePalette();
  const box = CARD_SIZES[size];
  const h = Math.round(height * PREVIEW_SHARE);
  const w = Math.round((h * box.width) / box.height);
  const frame = { width: w, height: h, borderRadius: 4 * s, overflow: "hidden" as const, backgroundColor: night ? palette.hairline : palette.inkLine };
  return (
    <View className="items-center" testID="share-preview" accessible accessibilityRole="image" accessibilityLabel={`The ${LOOK_WORDS[look].toLowerCase()} ${SIZE_WORDS[size].toLowerCase()} card of ${fields.name}`}>
      <View style={frame} importantForAccessibility="no-hide-descendants">
        {drawn.status === "ready" ? (
          <Image testID="share-preview-image" source={{ uri: drawn.file.uri }} alt={DECORATIVE_ALT} contentFit="cover" style={{ width: w, height: h }} />
        ) : (
          <View className="flex-1 items-center justify-center" style={{ padding: 12 * s }}>
            <Text testID={drawn.status === "error" ? "share-error" : "share-drawing"} className={`text-center text-label ${night ? "text-muted" : "text-inkMuted"}`}>
              {drawn.status === "error" ? DRAW_FAILED : DRAWING}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

function Choice({ head, children }: { head: string; children: ReactNode }) {
  const night = useTheme() === "dark";
  return (
    <View className="mt-3">
      <Text className={`mb-1 text-label ${night ? "text-muted" : "text-inkMuted"}`}>{head}</Text>
      {children}
    </View>
  );
}

export function SharePanel({ fields, onDone, maxHeight }: { fields: ShareFields; onDone: () => void; maxHeight: number }) {
  const night = useTheme() === "dark";
  const [size, setSize] = useState<SizeName>("post");
  const [look, setLook] = useState<Look>("light");
  const [rows, setRows] = useState(true);
  const [said, setSaid] = useState("");
  // The switch is for a card that has game rows; the card without them is the same card.
  const shown = rows ? fields : withoutGame(fields);
  const drawn = useDrawnCard(shown, look, size);
  const say = (outcome: Outcome) => {
    const words = OUTCOME_WORDS[outcome];
    setSaid(words);
    if (words) announce(words);
  };
  const sharePicture = () => {
    if (drawn.status !== "ready") return;
    sendPicture(drawn.file, tickSent).then(say);
  };
  const copy = () => {
    copyShareText(shareText(shown)).then((outcome) => {
      if (outcome === "text") tickSent();
      say(outcome);
    });
  };
  const surface = night ? "night" : "paper";
  return (
    <PaperSheet
      title={shareTitle(fields)}
      night={night}
      maxHeight={maxHeight}
      footer={
        <View className="mt-4">
          <PrimaryButton testID="share-picture" label={SHARE_PICTURE} surface={surface} disabled={drawn.status !== "ready"} onPress={sharePicture} />
          <View className="mt-1 flex-row items-center justify-center" style={{ gap: 8 }}>
            <TextButton testID="share-copy-text" label={COPY_TEXT} tone={night ? "accent" : "ink"} onPress={copy} />
            <TextButton testID="share-done" label={DONE} tone={night ? "accent" : "ink"} onPress={onDone} />
          </View>
        </View>
      }
    >
      <Preview fields={shown} look={look} size={size} drawn={drawn} />
      <Choice head={SIZE_HEAD}>
        <Segmented options={SIZE_OPTIONS} value={SIZE_WORDS[size] as (typeof SIZE_OPTIONS)[number]} onChange={(word) => setSize(sizeOf(word))} testIDPrefix="share-size" accessibilityLabel={SIZE_HEAD} stretch />
      </Choice>
      <Choice head={LOOK_HEAD}>
        <Segmented options={LOOK_OPTIONS} value={LOOK_WORDS[look] as (typeof LOOK_OPTIONS)[number]} onChange={(word) => setLook(lookOf(word))} testIDPrefix="share-look" accessibilityLabel={LOOK_HEAD} stretch />
      </Choice>
      {fields.game ? (
        <View className="mt-2">
          <SettingSwitch testID="share-rows" surface={surface} label={ROWS_LABEL} detail={ROWS_DETAIL} value={rows} onChange={setRows} />
        </View>
      ) : null}
      <Text testID="share-said" accessibilityLiveRegion="polite" className={`mt-3 min-h-[20px] text-center text-label ${night ? "text-muted" : "text-inkMuted"}`}>
        {said}
      </Text>
    </PaperSheet>
  );
}
