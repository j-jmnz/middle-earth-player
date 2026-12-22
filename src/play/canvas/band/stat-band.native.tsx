// The stat band at the foot of a card on a small phone's table (docs/design-system-table.md, Small phones): each stat's icon and its number now, on the strip's ground
// and upright. A changed number has a triangle and takes the good or the danger colour, and the stat that counts in the open moment is lit. stat-band.ts says where each stands.
import { Group, Path, RoundedRect, Rect as SkRect, Text } from "@shopify/react-native-skia";

import type { AvatarStats } from "../../cards/avatar/avatar-stats.ts";
import type { Rect } from "../../layout/layout.ts";
import { cardCorner } from "../../../ui/card-corner.ts";
import type { IconName } from "../../../ui/icon-map.ts";
import { withAlphaHex, type TableTokens } from "../../../ui/tokens.ts";
import { groundOf, statInk } from "../avatars/avatar-marks.native.tsx";
import { BadgeIcon, type Fonts, type TokenImages } from "../pieces.native.tsx";
import { bandPlan } from "./stat-band.ts";

const ICON: Readonly<Record<AvatarStats["stats"][number]["stat"], IconName>> = { willpower: "willpower", attack: "attack", defense: "defense", threat: "threat", questPoints: "questPoints" };

// The room of the triangle beside a changed number: up for raised, down for lowered, so the change does not hang on colour.
const TICK = 4;
const tickPath = (x: number, mid: number, up: boolean) => (up ? `M ${x} ${mid + 1.5} L ${x + 3.4} ${mid + 1.5} L ${x + 1.7} ${mid - 2} Z` : `M ${x} ${mid - 1.5} L ${x + 3.4} ${mid - 1.5} L ${x + 1.7} ${mid + 2} Z`);

/** `rect` is the part of the card above the band (shownBounds), and `height` the band's; the numbers stand in the part its neighbours in a squeezed row leave uncovered (`left`, `room`), which a line ends. */
export function StatBand({ rect, height, left: from, room, stats, lit: litStat, fonts, images, t, s }: { rect: Rect; height: number; left: number; room: number | null; stats: AvatarStats; lit: string | null; fonts: Fonts; images: TokenImages; t: TableTokens; s: number }) {
  const font = fonts.stat;
  const texts = stats.stats.map((one) => String(one.current));
  const plan = bandPlan(stats.stats.map((one, index) => font.getTextWidth(texts[index] ?? "") + (one.current === one.printed ? 0 : TICK)), room ?? rect.w, s);
  const left = rect.x + from;
  const top = rect.y + rect.h;
  const mid = top + height / 2;
  const radius = cardCorner(rect.w, rect.h + height);
  return (
    <Group clip={{ rect: { x: rect.x, y: rect.y, width: rect.w, height: rect.h + height }, rx: radius, ry: radius }}>
      <SkRect x={rect.x} y={top} width={rect.w} height={height} color={groundOf(t)} />
      {stats.stats.map((one, index) => {
        const cell = plan.cells[index];
        if (!cell) return null;
        const lit = one.stat === litStat;
        const ink = statInk(one, lit, t);
        return (
          <Group key={one.stat}>
            {lit ? <RoundedRect x={left + cell.icon - 1} y={top + 1} width={cell.width + 2} height={height - 2} r={3 * s} color={t.accent} /> : null}
            {plan.iconSize > 0 ? <BadgeIcon name={ICON[one.stat]} x={left + cell.icon} y={mid - plan.iconSize / 2} size={plan.iconSize} color={lit ? t.onAccent : t.muted} images={images} /> : null}
            {one.current === one.printed ? null : <Path path={tickPath(left + cell.icon + cell.width - TICK + 0.6, mid, one.current > one.printed)} color={ink} />}
            <Text x={left + cell.text} y={mid + font.getSize() * 0.35} text={texts[index] ?? ""} font={font} color={ink} />
          </Group>
        );
      })}
      {/* Where a neighbour starts, so two cards' numbers do not read as one row. */}
      {room != null && from + room < rect.w ? <SkRect x={left + room - 1} y={top} width={1} height={height} color={withAlphaHex(t.bone, 0.45)} /> : null}
    </Group>
  );
}
