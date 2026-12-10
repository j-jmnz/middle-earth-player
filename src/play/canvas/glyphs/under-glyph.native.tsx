// The small glyph a counted pill wears before its number where its words do not fit (UnderMarkView): the facedown card for cards held under a card, a snowflake for Frostbite
// (docs/design-system-table.md, The Gap of Rohan's table pieces). Drawn from three crossing strokes, so it needs no icon asset.
import { Group, Line, RoundedRect, vec } from "@shopify/react-native-skia";

/** The glyph's box is 7 pt wide and 10 pt tall at Medium, `x` its left edge and `y` its top; `kind` is the pill's `glyph`, none for the facedown card. */
export function UnderGlyph({ kind, x, y, color, s }: { kind: "frost" | undefined; x: number; y: number; color: string; s: number }) {
  if (kind !== "frost") return <RoundedRect x={x} y={y} width={7 * s} height={10 * s} r={1.5 * s} color={color} style="stroke" strokeWidth={1 * s} />;
  // Three strokes through the centre of the box, 60 degrees apart, each 4.4 pt either way from it.
  const cx = x + 3.5 * s;
  const cy = y + 5 * s;
  const arm = 4.4 * s;
  const half = arm / 2;
  const lift = arm * 0.866;
  return (
    <Group>
      <Line p1={vec(cx, cy - arm)} p2={vec(cx, cy + arm)} color={color} style="stroke" strokeWidth={1.25 * s} strokeCap="round" />
      <Line p1={vec(cx - lift, cy - half)} p2={vec(cx + lift, cy + half)} color={color} style="stroke" strokeWidth={1.25 * s} strokeCap="round" />
      <Line p1={vec(cx - lift, cy + half)} p2={vec(cx + lift, cy - half)} color={color} style="stroke" strokeWidth={1.25 * s} strokeCap="round" />
    </Group>
  );
}
