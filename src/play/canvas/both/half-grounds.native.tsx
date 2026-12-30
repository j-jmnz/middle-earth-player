// The grounds of the two halves (docs/design-system-table.md, Both players): the half of the player who is asked is lit and wears a gold line on its top edge, the other one is a shade darker. The mark is never
// the colour alone: the line and the word at the dial say it too.
import { Group, Rect as SkRect, RoundedRect } from "@shopify/react-native-skia";

import type { HalfPlace } from "../../layout/layout.ts";
import { withAlphaHex, type TableTokens } from "../../../ui/tokens.ts";

const LINE = 2;
const ROUND = 8;

// The asked half is lighter than the table and the other one darker, on a light table too: there `bone` is the ink and `night` the ground.
function washes(t: TableTokens): { asked: string; other: string } {
  return t.depth === "light" ? { asked: withAlphaHex(t.glow, 0.3), other: withAlphaHex(t.shade, 0.12) } : { asked: withAlphaHex(t.bone, 0.1), other: withAlphaHex(t.night, 0.34) };
}

export function HalfGrounds({ halves, height, t, s }: { halves: readonly HalfPlace[]; height: number; t: TableTokens; s: number }) {
  const wash = washes(t);
  return (
    <>
      {halves.map(({ seat, acting, box }) => (
        <Group key={seat}>
          {/* The ground runs past the canvas's foot, so only its top corners are round. */}
          <RoundedRect x={box.x} y={box.y} width={box.w} height={height - box.y + ROUND * s} r={ROUND * s} color={acting ? wash.asked : wash.other} />
          {acting ? <SkRect x={box.x + ROUND * s} y={box.y} width={box.w - 2 * ROUND * s} height={LINE * s} color={t.turn} /> : null}
        </Group>
      ))}
    </>
  );
}
