// The Profile's rows (docs/design-system.md, Profile): a quest or a hero with the player's win rate as a figure at the end, a thin
// bar filled to that rate and a line under it. Views and text only.
import type { ReactNode } from "react";
import { View } from "react-native";

import { ProgressBar } from "../kit/chrome";
import { CardThumb } from "../images/picture";
import { Text } from "../../ui/text";
import { rowSurface } from "../../ui/surfaces";
import { useTableTokens } from "../../ui/use-table-tokens";
import { useUiScale } from "../../ui/ui-scale";
import type { TableToken } from "../../ui/tokens";

const PORTRAIT = 44;

/** A hero's picture in a ring tinted by its sphere (no ring colour for a hero with no sphere: the faint token). The row's own label names it, so it is hidden from a screen reader. */
export function Portrait({ code, imagesrc, tint }: { code: string; imagesrc: string | null; tint: TableToken }) {
  const t = useTableTokens();
  const s = useUiScale();
  const size = PORTRAIT * s;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" className="overflow-hidden" style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: t[tint] }}>
      {/* The card is larger than the ring and shifted so the hero's painting fills it. */}
      <View style={{ width: size * 1.6, height: size * 1.6 * 1.4, marginLeft: -size * 0.3, marginTop: -size * 0.12 }}>
        <CardThumb code={code} imagesrc={imagesrc} width={size * 1.6} height={size * 1.6 * 1.4} />
      </View>
    </View>
  );
}

/** One row. `rate` is 0 to 1, or null with no game (no figure, an empty bar). `said` is the whole row for a screen reader. `all` (after Compare with all players) puts a mark at everyone's rate on the bar and its line at the row's foot (`allTestID`); the line joins `said`. */
export function RateRow({ testID, title, titleProps, rate, rateWords, line, said, leading, all, allTestID }: { testID: string; title: string; titleProps?: object; rate: number | null; rateWords: string | null; line: string; said: string; leading?: ReactNode; all?: { rate: number | null; line: string }; allTestID?: string }) {
  const t = useTableTokens();
  const s = useUiScale();
  return (
    <View testID={testID} accessible accessibilityLabel={all ? `${said}, ${all.line}` : said} className="mb-1.5 min-h-14 flex-row items-center overflow-hidden rounded-item py-2" style={{ paddingLeft: 14 * s, paddingRight: 14 * s, ...rowSurface(false, t) }}>
      {leading ? <View className="mr-3">{leading}</View> : null}
      <View className="flex-1">
        <View className="flex-row items-center gap-3">
          <Text verbatim {...titleProps} numberOfLines={2} className="flex-1 font-display text-heading text-bone">
            {title}
          </Text>
          {rateWords ? <Text className="font-display text-heading text-accentHigh">{rateWords}</Text> : null}
        </View>
        <View className="my-1.5">
          <ProgressBar value={rate ?? 0} max={1} marker={all?.rate ?? null} halo={rowSurface(false, t).backgroundColor?.slice(0, 7)} />
        </View>
        <Text className="text-label text-muted">{line}</Text>
        {all ? (
          <Text testID={allTestID} className="mt-0.5 text-label text-muted">
            {all.line}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** A row with no bar: a title, a figure at the end in the accent (none for a row whose line is the breakdown of a figure another row shows) and an optional line under it (a count, a streak, a record). `said` is the whole row for a screen reader. */
export function FactRow({ testID, title, figure, line, said }: { testID: string; title: string; figure?: string | null; line?: string | null; said: string }) {
  const t = useTableTokens();
  const s = useUiScale();
  return (
    <View testID={testID} accessible accessibilityLabel={said} className="mb-1.5 min-h-14 justify-center overflow-hidden rounded-item py-2" style={{ paddingLeft: 14 * s, paddingRight: 14 * s, ...rowSurface(false, t) }}>
      <View className="flex-row items-center gap-3">
        <Text numberOfLines={2} className="flex-1 font-display text-heading text-bone">
          {title}
        </Text>
        {figure != null ? <Text className="font-display text-heading text-accentHigh">{figure}</Text> : null}
      </View>
      {line ? <Text className="mt-0.5 text-label text-muted">{line}</Text> : null}
    </View>
  );
}
