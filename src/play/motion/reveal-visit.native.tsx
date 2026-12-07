// A revealed card's large copy over the table (docs/design-system-table.md, Motion, Reveal; motion/reveal.ts): the night veil under it,
// the card on its way from its deck to the centre and on to its place, and the line that says what it did (none for a card that waits for a
// tap). It is drawn from the state's one clock, like every card motion, and ignores touches: a touch on the canvas finishes the clock, or
// opens the card that waits for a tap (card-motion.native.tsx, hand-gestures.native.ts).
import { Group, RoundedRect, Rect as SkRect, Text, vec, type SkFont } from "@shopify/react-native-skia";
import type { ReactNode } from "react";
import { useDerivedValue } from "react-native-reanimated";

import { cardFrame } from "../canvas/frame.ts";
import type { TableTokens } from "../../ui/tokens.ts";
import { SHAPE } from "../../ui/motion-tokens.ts";
import type { Clock } from "./card-motion.native.tsx";
import { clockMs } from "./pose.ts";
import { visitPoseAt, type Visit } from "./reveal.ts";

/** The height of the line's pill, in Medium's points. */
export const CAPTION_H = 32;

/** The line's box under the shown card: centred on `x`, its top at `y`. */
export type CaptionPlace = { x: number; y: number };

export function Visiting({ visit, clock, width, height, caption, at, font, t, s, back, children }: { visit: Visit; clock: Clock; width: number; height: number; caption: string; at: CaptionPlace; font: SkFont; t: TableTokens; s: number; back: ReactNode; children: ReactNode }) {
  const { cx, cy } = cardFrame(visit.slot);
  const origin = vec(cx, cy);
  const { progress, epoch, k, span } = clock;
  const state = clock.at;
  const pose = useDerivedValue(() => visitPoseAt(visit, clockMs(epoch.get(), state, progress.get(), span), k), [visit, state, k, span]);
  const transform = useDerivedValue(() => [{ translateX: pose.get().dx }, { translateY: pose.get().dy }, { scale: pose.get().scale }]);
  const turn = useDerivedValue(() => [{ scaleX: pose.get().flipX }]);
  const opacity = useDerivedValue(() => pose.get().opacity);
  const faceOpacity = useDerivedValue(() => (pose.get().back ? 0 : 1));
  const backOpacity = useDerivedValue(() => (pose.get().back ? 1 : 0));
  // A card that waits for a tap stands over a darker veil (motion-tokens.ts, revealWaitVeil).
  const strength = visit.pace.tap ? SHAPE.revealWaitVeil : SHAPE.revealVeil;
  const veil = useDerivedValue(() => pose.get().veil * strength);
  const said = useDerivedValue(() => pose.get().veil);
  const padX = 12 * s;
  const boxH = CAPTION_H * s;
  const boxW = font.getTextWidth(caption) + padX * 2;
  return (
    <Group>
      <SkRect x={0} y={0} width={width} height={height} color={t.night} opacity={veil} />
      <Group transform={transform} origin={origin} opacity={opacity}>
        <Group transform={turn} origin={origin}>
          <Group opacity={faceOpacity}>{children}</Group>
          <Group opacity={backOpacity}>{back}</Group>
        </Group>
      </Group>
      {caption === "" ? null : (
        <Group opacity={said}>
          <RoundedRect x={at.x - boxW / 2} y={at.y} width={boxW} height={boxH} r={boxH / 2} color={t.raisedTop} />
          <RoundedRect x={at.x - boxW / 2} y={at.y} width={boxW} height={boxH} r={boxH / 2} color={t.hairline} style="stroke" strokeWidth={1 * s} />
          <Text x={at.x - boxW / 2 + padX} y={at.y + boxH / 2 + font.getSize() * 0.35} text={caption} font={font} color={t.bone} />
        </Group>
      )}
    </Group>
  );
}
