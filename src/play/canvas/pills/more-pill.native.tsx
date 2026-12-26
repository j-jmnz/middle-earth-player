// The night pill with three dots that stands for the effects a card has no room to draw (docs/design-system-table.md, Tokens and effects): never a bare count, since the effect pills hold the numbers now and "2" would read as one of them. The preview lists every effect.
import { Circle, Group, RoundedRect } from "@shopify/react-native-skia";

import type { TableTokens } from "../../../ui/tokens.ts";
import { MORE_W } from "../badge-room.ts";

export function MorePill({ x, y, t, s }: { x: number; y: number; t: TableTokens; s: number }) {
  const size = MORE_W * s;
  return (
    <Group>
      <RoundedRect x={x} y={y} width={size} height={size} r={size / 2} color={t.night} />
      {[4, 7.5, 11].map((at) => (
        <Circle key={at} cx={x + at * s} cy={y + size / 2} r={1.2 * s} color={t.bone} />
      ))}
    </Group>
  );
}
