// A feat's sheet (docs/design-system-feats.md, A feat's sheet): a parchment `PaperSheet` (a dark one on the Dark theme) in a `SheetModal`, opened from a cell of a family's page or of the search results, a Latest badge or a Feats
// earned row, closed with Done, the scrim, Back or the escape gesture. Centred, top to bottom: the picture on its seat (144), a button that shows it large (enlarged.tsx), the tier and state, the name, the condition. An earned feat adds its record (the date, the scenario, the decks, the game) and See this
// game in History; a feat ahead its progress and four lines. The sheet scrolls under a pinned Done; at 200% text the rows stack. The model is built by `earnedModel` and `aheadModel` (pure, sheet-model.ts).
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";

import { Text } from "../../ui/text";
import { useTheme } from "../../ui/theme";
import { useUiScale } from "../../ui/ui-scale";
import { withAlphaHex } from "../../ui/tokens";
import { useReaderMode } from "../../ui/screen-reader";
import { focusNode, SETTLE_MS } from "../../ui/use-reader-focus";
import { useSizeClass } from "../../ui/use-size-class";
import { useWords } from "../../ui/words";
import { PaperSheet, PrimaryButton, TextButton } from "../kit/chrome";
import { Eyebrow } from "../kit/chrome-text";
import { usePalette } from "../kit/palette-hook";
import { SheetModal } from "../kit/sheet-modal";
import { useTotals } from "../stats/totals";
import { backCloses, type Place } from "./enlarge-model";
import { EnlargedBadge } from "./enlarged";
import { FeatPicture } from "./picture";
import { RemovePost } from "./share/discord-post";
import { ShareButton } from "./share/share-button";
import { SharePanel } from "./share/share-panel";
import type { SheetModel } from "./sheet-model";
import { featName, featText, isCounted, progressWords, rarityOf, sheetEyebrow, sheetTitleLabel } from "./words";

// The sheet's height as a share of the window's, so Done is on screen whatever the window.
const SHEET_SHARE = 0.9;

/** The bar of a feat's progress: ink on a faint ink track on paper, bone on a faint hairline track on the dark sheet. */
function PaperBar({ value, max, night }: { value: number; max: number; night: boolean }) {
  const palette = usePalette();
  const track = night ? palette.hairline : palette.inkLine;
  const fill = night ? palette.bone : palette.ink;
  const share = max <= 0 ? 0 : Math.max(0, Math.min(1, value / max));
  return (
    <View className="overflow-hidden rounded-control" style={{ height: 3, backgroundColor: withAlphaHex(track, night ? 1 : 0.25) }} importantForAccessibility="no-hide-descendants">
      <View className="rounded-control" style={{ height: 3, width: `${Math.round(share * 100)}%`, backgroundColor: fill }} />
    </View>
  );
}

/** One record row: the label at the left in muted ink, the value at the right in ink, a rule under it at 25%. Stacked, label over value, at large text. */
function Row({ id, label, value, stacked, first, night }: { id: string; label: string; value: string; stacked: boolean; first: boolean; night: boolean }) {
  const s = useUiScale();
  const palette = usePalette();
  const rule = night ? palette.hairline : palette.inkLine;
  return (
    <View testID={`feat-sheet-row-${id}`} style={{ paddingVertical: 10 * s, gap: 2 * s, flexDirection: stacked ? "column" : "row", justifyContent: "space-between", borderTopWidth: first ? 0 : 1, borderTopColor: withAlphaHex(rule, night ? 1 : 0.25) }}>
      <Text className={`text-label ${night ? "text-muted" : "text-inkMuted"}`} style={stacked ? undefined : { flexShrink: 0, maxWidth: "45%" }}>
        {label}
      </Text>
      <Text className={`text-label ${night ? "text-bone" : "text-ink"}`} style={stacked ? undefined : { flex: 1, textAlign: "right" }}>
        {value}
      </Text>
    </View>
  );
}

export function FeatSheet({ model, onClose, onHistory }: { model: SheetModel; onClose: () => void; onHistory: (history: NonNullable<SheetModel["history"]>) => void }) {
  const w = useWords();
  const { height } = useWindowDimensions();
  const { fontScale } = useWindowDimensions();
  const { s, size } = useSizeClass();
  // A sheet floats in the middle of a medium or expanded window, so its picture keeps 24 pt off the sheet's top edge.
  const floating = size !== "compact";
  const { feat } = model;
  // How rare the feat is, once the Profile has got the totals onto the device (stats/totals.ts); no request is made here.
  const { totals } = useTotals();
  const rarity = rarityOf(totals?.all.feats.find((one) => one.id === feat.id)?.games ?? 0, totals?.all.games ?? 0, w);
  const stacked = fontScale >= 1.5 || s >= 1.3;
  const night = useTheme() !== "light";
  // The badge shown large: where the badge stood (null while it is not), and the large badge's own close, which Back and the escape gesture call first.
  const [place, setPlace] = useState<Place | null>(null);
  const closeLarge = useRef<(() => void) | null>(null);
  const badge = useRef<ComponentRef<typeof Pressable>>(null);
  // The share sheet in this modal's place: Done, Back and the scrim return to the feat.
  const [sharing, setSharing] = useState(false);
  const reader = useReaderMode();
  const enlarged = place != null;
  const wasEnlarged = useRef(false);
  // After the large badge closes, a screen reader's focus goes back to the badge that opened it.
  useEffect(() => {
    if (enlarged) {
      wasEnlarged.current = true;
      return undefined;
    }
    if (!wasEnlarged.current || !reader) return undefined;
    wasEnlarged.current = false;
    const timer = setTimeout(() => focusNode(badge.current), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [enlarged, reader]);
  // Back and the escape gesture close the large badge first, then the share sheet, then the feat.
  const back = () => {
    if (backCloses(enlarged) === "badge") closeLarge.current?.();
    else if (sharing) setSharing(false);
    else onClose();
  };
  const enlarge = () => badge.current?.measureInWindow((x, y, width, height) => setPlace({ x, y, width, height }));
  return (
    <SheetModal
      visible
      onRequestClose={back}
      scrimLabel={sharing ? w.a11yCloseShare : w.a11yCloseFeat}
      overlay={place ? <EnlargedBadge feat={feat} earned={model.earned} from={place} closeRef={closeLarge} onClose={() => setPlace(null)} /> : null}
    >
      {sharing && model.share ? (
        <SharePanel fields={model.share} onDone={() => setSharing(false)} onLeave={onClose} maxHeight={height * SHEET_SHARE} />
      ) : (
        <View importantForAccessibility={enlarged ? "no-hide-descendants" : "auto"} accessibilityElementsHidden={enlarged} aria-hidden={enlarged}>
          <PaperSheet
            step={sheetEyebrow(feat, model.earned, w)}
            title={featName(feat, w)}
            titleLabel={sheetTitleLabel(feat, model.earned, w)}
            night={night}
            titleHidden={enlarged}
            maxHeight={height * SHEET_SHARE}
            lead={
              <Pressable ref={badge} testID="feat-sheet-enlarge" collapsable={false} accessibilityRole="button" accessibilityLabel={w.a11yEnlargeBadge} accessibilityHint={w.a11yEnlargeHint} onPress={enlarge} style={{ opacity: enlarged ? 0 : 1, marginTop: floating ? 24 * s : 0 }}>
                <FeatPicture id={feat.id} tier={feat.tier} size={144} locked={!model.earned} testID="feat-sheet-picture" />
              </Pressable>
            }
            footer={
              <View className="mt-4">
                <PrimaryButton testID="feat-done" label={w.dockDone} surface={night ? "night" : "paper"} onPress={onClose} />
              </View>
            }
          >
            <Text testID="feat-sheet-condition" className={`text-center text-body ${night ? "text-muted" : "text-inkMuted"}`}>
              {featText(feat, w)}
            </Text>
            {rarity ? (
              <View testID="feat-rarity" className="mt-3 items-center" accessible accessibilityLabel={rarity.rare ? `${w.ftRareOverline}. ${rarity.line}` : rarity.line}>
                {rarity.rare ? <Eyebrow tone={night ? "moon" : "inkLabel"}>{w.ftRareOverline}</Eyebrow> : null}
                <Text className={`text-center text-label ${night ? "text-bone" : "text-ink"}`}>{rarity.line}</Text>
              </View>
            ) : null}
            {isCounted(model.progress) ? (
              <View testID="feat-sheet-progress" className="mt-4" accessible accessibilityLabel={progressWords(feat, model.progress, w)}>
                <PaperBar value={model.progress.have} max={model.progress.need} night={night} />
                <View className="mt-1 flex-row justify-between" style={{ gap: 8 }}>
                  <Text className={`text-label ${night ? "text-bone" : "text-ink"}`}>{progressWords(feat, model.progress, w)}</Text>
                </View>
              </View>
            ) : null}
            <View className="mt-4">
              {model.rows.map((row, at) => (
                <Row key={row.id} id={row.id} label={row.label} value={row.value} stacked={stacked} first={at === 0} night={night} />
              ))}
            </View>
            {model.history ? (
              <View className="mt-1 items-center">
                <TextButton testID="feat-history" label={w.ftHistoryLink} tone={night ? "accent" : "ink"} onPress={() => model.history && onHistory(model.history)} />
              </View>
            ) : null}
            {model.earned && model.share ? (
              <View className="mt-1 items-center">
                <ShareButton testID="feat-share" label={w.ftShareNamed({ name: feat.name })} night={night} onPress={() => setSharing(true)} />
              </View>
            ) : null}
            {model.earned && model.share ? <RemovePost id={model.share.post.id} night={night} /> : null}
          </PaperSheet>
        </View>
      )}
    </SheetModal>
  );
}
