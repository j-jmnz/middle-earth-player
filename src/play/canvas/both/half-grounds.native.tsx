// The grounds of the two halves (docs/design-system-table.md, Both players): the half of the player who is asked is lit and wears a gold line on its top edge, the other one is a shade darker. The mark is never
// the colour alone: the line and the word at the dial say it too.
import { Group, Rect as SkRect, RoundedRect } from "@shopify/react-native-skia";

import type { HalfPlace } from "../../layout/layout.ts";
import { withAlphaHex, type TableTokens } from "../../../ui/tokens.ts";

const LINE = 2;
const ROUND = 8;

export function HalfGrounds({ halves, height, t, s }: { halves: readonly HalfPlace[]; height: number; t: TableTokens; s: number }) {
  return (
    <>
      {halves.map(({ seat, acting, box }) => (
        <Group key={seat}>
          {/* The ground runs past the canvas's foot, so only its top corners are round. */}
          <RoundedRect x={box.x} y={box.y} width={box.w} height={height - box.y + ROUND * s} r={ROUND * s} color={acting ? withAlphaHex(t.bone, 0.1) : withAlphaHex(t.night, 0.34)} />
          {acting ? <SkRect x={box.x + ROUND * s} y={box.y} width={box.w - 2 * ROUND * s} height={LINE * s} color={t.turn} /> : null}
        </Group>
      ))}
    </>
  );
}
