// The share sheet's content (docs/design-system-feats.md, The share sheet): the card drawn small, a Size and a Look choice, a switch that leaves out the game's rows (shown only when the card has them), and, pinned
// under them, the status line, Share picture, Copy text and Done. A short window (a phone on its side) puts the card at the left and the choices at the right. The card is drawn after the sheet opens
// (use-drawn-card.ts); the picture and the text are made on the device and go nowhere but the system share sheet, the clipboard or a download the player chose (PRIVACY.md). One haptic plays when a hand-off is accepted, and nothing moves.
import { Image } from "expo-image";
import { useEffect, useState, type ReactNode } from "react";
import { useWindowDimensions, View } from "react-native";

import { CARD_SIZES } from "../../../campaign/feats/share/layout.ts";
import type { Look, ShareCard, SizeName } from "../../../campaign/feats/share/layout.ts";
import { cardText } from "../../../campaign/feats/share/text.ts";
import { announce } from "../../../ui/announce";
import { DECORATIVE_ALT } from "../../../ui/decorative";
import { tickSent } from "../../../ui/haptics";
import { Segmented } from "../../../ui/segmented";
import { Text } from "../../../ui/text";
import { useTheme } from "../../../ui/theme";
import { useSizeClass } from "../../../ui/use-size-class";
import { useUiScale } from "../../../ui/ui-scale";
import { PaperSheet, PrimaryButton, SettingSwitch, TextButton } from "../../kit/chrome";
import { usePalette } from "../../kit/palette-hook";
import { copyText } from "../../table/clipboard";
import { WITHOUT_GAME } from "./discord-words";
import { sendPicture } from "./send-picture";
import { useDiscordPost } from "./discord-post";
import { isFeatCard, withoutGame, type ShareInput } from "./share-fields";
import {
  COPY_TEXT,
  DONE,
  DRAWING,
  DRAW_FAILED,
  LOOK_HEAD,
  LOOK_OPTIONS,
  LOOK_WORDS,
  OUTCOME_WORDS,
  PREVIEW_HEIGHT_SHARE,
  ROWS_DETAIL,
  ROWS_LABEL,
  SHARE_PICTURE,
  SIZE_HEAD,
  SIZE_OPTIONS,
  SIZE_WORDS,
  cardWords,
  lookOf,
  shareTitle,
  sizeOf,
  type Outcome,
} from "./share-words";
import { useDrawnCard, type Drawn } from "./use-drawn-card";

// The status line's height in points, kept whether it has words or not, so nothing under it moves when it fills.
const STATUS_LINE = 20;

async function copyShareText(text: string): Promise<Outcome> {
  return (await copyText(text)) ? "text" : "textFailed";
}

/** What a screen reader hears for the card: that it is drawing, that it failed, or what the finished card is. */
function previewLabel(fields: ShareCard, look: Look, size: SizeName, drawn: Drawn): string {
  if (drawn.status === "drawing") return DRAWING;
  if (drawn.status === "error") return DRAW_FAILED;
  return `The ${cardWords(fields, look, size)}`;
}

/** The card drawn small, in its own proportions; a quiet box of the same shape stands in while it draws, and says so when it could not. */
function Preview({ fields, look, size, drawn, share }: { fields: ShareCard; look: Look; size: SizeName; drawn: Drawn; share: number }) {
  const { height } = useWindowDimensions();
  const s = useUiScale();
  const night = useTheme() !== "light";
  const palette = usePalette();
  const box = CARD_SIZES[size];
  const h = Math.round(height * share);
  const w = Math.round((h * box.width) / box.height);
  // A pale paper fill on the parchment sheet and the quiet hairline fill on the dark one, so the words stand clear on both.
  const frame = { width: w, height: h, borderRadius: 4 * s, overflow: "hidden" as const, backgroundColor: night ? palette.hairline : palette.paperPressed };
  const error = drawn.status === "error";
  return (
    <View className="items-center" testID="share-preview" accessible accessibilityRole="image" accessibilityLabel={previewLabel(fields, look, size, drawn)}>
      <View style={frame} importantForAccessibility="no-hide-descendants">
        {drawn.status === "ready" ? (
          <Image testID="share-preview-image" source={{ uri: drawn.file.uri }} alt={DECORATIVE_ALT} contentFit="cover" style={{ width: w, height: h }} />
        ) : (
          <View className="flex-1 items-center justify-center" style={{ padding: 12 * s }}>
            <Text testID={error ? "share-error" : "share-drawing"} className={`text-center text-label ${night ? "text-muted" : "text-ink"}`}>
              {error ? DRAW_FAILED : DRAWING}
            </Text>
            {drawn.status === "error" && drawn.reason !== "" ? (
              <Text testID="share-error-reason" className={`mt-2 text-center text-label ${night ? "text-muted" : "text-inkMuted"}`} style={{ opacity: 0.7 }}>
                {drawn.reason}
              </Text>
            ) : null}
          </View>
        )}
      </View>
    </View>
  );
}

function Choice({ head, children }: { head: string; children: ReactNode }) {
  const night = useTheme() !== "light";
  return (
    <View className="mt-3">
      <Text className={`mb-1 text-label ${night ? "text-muted" : "text-inkMuted"}`}>{head}</Text>
      {children}
    </View>
  );
}

/** `onLeave` closes the whole sheet before Settings opens (a feat's sheet closes with it); it is `onDone` when the panel stands alone. */
export function SharePanel({ fields, onDone, onLeave, maxHeight }: { fields: ShareInput; onDone: () => void; onLeave?: () => void; maxHeight: number }) {
  const night = useTheme() !== "light";
  const { short, s } = useSizeClass();
  const [size, setSize] = useState<SizeName>("post");
  const [look, setLook] = useState<Look>("light");
  const [rows, setRows] = useState(true);
  const [said, setSaid] = useState("");
  // The switch is for a feat's card that has game rows; the card without them is the same card. A game card and a family card are one card each, and the Discord server takes neither.
  const feat = isFeatCard(fields) ? fields : null;
  const shown = rows || feat === null ? fields : withoutGame(feat);
  const drawn = useDrawnCard(shown, look, size);
  const failed = drawn.status === "error";
  // The failure is spoken once, when it happens; the preview's label keeps it for a reader who comes to the card later.
  useEffect(() => {
    if (failed) announce(DRAW_FAILED);
  }, [failed]);
  const sayWords = (words: string) => {
    setSaid(words);
    if (words) announce(words);
  };
  const say = (outcome: Outcome) => sayWords(OUTCOME_WORDS[outcome]);
  const discord = useDiscordPost({ fields: feat, rows, look, size, drawn, say: sayWords, onLeave: onLeave ?? onDone, maxHeight });
  // A new choice is a new card: what the last tap said is about the one before.
  const choose = (change: () => void) => {
    change();
    setSaid("");
  };
  const sharePicture = () => {
    if (drawn.status !== "ready") return;
    sendPicture(drawn.file, tickSent).then(say);
  };
  const copy = () => {
    copyShareText(cardText(shown)).then((outcome) => {
      if (outcome === "text") tickSent();
      say(outcome);
    });
  };
  // The switch is above the foot and decides what the post holds: while it is off the foot says so beside the Discord control.
  const gameOff = feat?.game != null && !rows;
  const surface = night ? "night" : "paper";
  const tone = night ? "accent" : "ink";
  // A short window with large text has no height for two rows of buttons under the choices: Done stays pinned beside Share picture, and Copy text with the post's own buttons go at the end of what scrolls.
  const roomy = !short || s < 1.15;
  const preview = <Preview fields={shown} look={look} size={size} drawn={drawn} share={((short ? PREVIEW_HEIGHT_SHARE.short : PREVIEW_HEIGHT_SHARE.tall) * (roomy ? 1 : 0.7)) / Math.max(1, s)} />;
  const pictureButton = <PrimaryButton testID="share-picture" label={SHARE_PICTURE} surface={surface} disabled={drawn.status !== "ready"} onPress={sharePicture} />;
  const copyButton = <TextButton testID="share-copy-text" label={COPY_TEXT} tone={tone} onPress={copy} />;
  const doneButton = <TextButton testID="share-done" label={DONE} tone={tone} onPress={onDone} />;
  const textButtons = roomy ? (
    <>
      {copyButton}
      {discord.extras}
      {doneButton}
    </>
  ) : (
    doneButton
  );
  const sizeChoice = (
    <Choice head={SIZE_HEAD}>
      <Segmented options={SIZE_OPTIONS} value={SIZE_WORDS[size]} onChange={(word) => choose(() => setSize(sizeOf(word)))} testIDPrefix="share-size" accessibilityLabel={SIZE_HEAD} stretch />
    </Choice>
  );
  const lookChoice = (
    <Choice head={LOOK_HEAD}>
      <Segmented options={LOOK_OPTIONS} value={LOOK_WORDS[look]} onChange={(word) => choose(() => setLook(lookOf(word)))} testIDPrefix="share-look" accessibilityLabel={LOOK_HEAD} stretch />
    </Choice>
  );
  const choices = (
    <>
      {short ? (
        // A short window sets Size and Look side by side, so the Discord control fits under the switch without a scroll.
        <View className="flex-row" style={{ gap: 12 * s }}>
          <View className="min-w-0 flex-1">{sizeChoice}</View>
          <View className="min-w-0 flex-1">{lookChoice}</View>
        </View>
      ) : (
        <>
          {sizeChoice}
          {lookChoice}
        </>
      )}
      {feat?.game ? (
        <View className="mt-2">
          <SettingSwitch testID="share-rows" surface={surface} label={ROWS_LABEL} detail={ROWS_DETAIL} value={rows} onChange={(on) => choose(() => setRows(on))} />
        </View>
      ) : null}
      {short && discord.button ? <View className="mt-2">{discord.button}</View> : null}
      {roomy ? null : (
        <View className="mt-1 flex-row flex-wrap items-center justify-center" style={{ columnGap: 8 }}>
          {copyButton}
          {discord.extras}
        </View>
      )}
    </>
  );
  if (discord.confirm) return discord.confirm;
  return (
    <PaperSheet
      title={shareTitle(fields)}
      night={night}
      maxHeight={maxHeight}
      footer={
        <View className="mt-3">
          <Text testID="share-said" className={`text-center text-label ${night ? "text-muted" : "text-inkMuted"}`} style={{ minHeight: STATUS_LINE * s }}>
            {said}
          </Text>
          {short ? (
            // A short window keeps the foot to one row, so the card and the choices have the height.
            <View className="flex-row flex-wrap items-center justify-center" style={{ gap: 8 }}>
              <View className="min-w-0 flex-1" style={{ minWidth: 160 * s }}>
                {pictureButton}
              </View>
              {textButtons}
            </View>
          ) : (
            <>
              {pictureButton}
              {discord.button ? (
                <View className="mt-2">
                  {discord.button}
                  {gameOff ? (
                    <Text testID="share-without-game" className={`mt-1 text-center text-label ${night ? "text-muted" : "text-inkMuted"}`}>
                      {WITHOUT_GAME}
                    </Text>
                  ) : null}
                </View>
              ) : null}
              <View className="mt-1 flex-row flex-wrap items-center justify-center" style={{ columnGap: 8 }}>
                {textButtons}
              </View>
            </>
          )}
        </View>
      }
    >
      {short ? (
        <View className="flex-row items-start" style={{ gap: 16 * s }}>
          {preview}
          <View className="min-w-0 flex-1">{choices}</View>
        </View>
      ) : (
        <>
          {preview}
          {choices}
        </>
      )}
    </PaperSheet>
  );
}
