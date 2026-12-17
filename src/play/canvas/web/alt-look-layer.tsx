// The Alt look's card (docs/design-system-table.md, Pointer and keys; web/alt-look-events.ts sets it): the card the pointer is on, large, across the middle of the table from the pointer, for as long as Alt is held. It is
// no layer of the table's: no scrim, no focus, no Back step and no pointer (`pointer-events: none`), so a click goes through it to the table. It draws the card as the
// preview does (`PreviewPicture`) at its own size (`altLookSize`) inside the table's block less the command column, with no keyword chips or buttons. It fades in over
// `MOTION.menuEnter` and goes at once; under reduced motion it comes at once too. Mounted by the web table gate (play/canvas/table-canvas.tsx) beside the canvas; this
// component renders for a move over a card, the canvas never does. The phone has no such layer.
import { useEffect } from "react";
import type { ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useStore } from "zustand";

import { PreviewPicture, type PreviewCard } from "../../cards/card-preview.tsx";
import { PREVIEW_Z } from "../../cards/preview-size.ts";
import type { PictureSource } from "../table-canvas-types.ts";
import { cardCorner } from "../../../ui/card-corner.ts";
import { timing, useMotionScale } from "../../../ui/motion-run.ts";
import { MOTION } from "../../../ui/motion-tokens.ts";
import { useUiScale } from "../../../ui/ui-scale.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { altLookPlace, altLookSize, ALT_LOOK_GAP, ALT_LOOK_MARGIN } from "./alt-look-place.ts";
import { altLookStore, type AltLookRequest } from "./alt-look-store.ts";

// The page's own position: the look is placed in client points, whichever view it is mounted in. React Native's types leave it out; react-native-web passes it on.
const FIXED = "fixed" as string as ViewStyle["position"];

type Pictures = { picture: (key: string) => PictureSource | null; nameOf: (key: string) => string; revision: number };

// The picture is looked up here, with the revision as an argument, so a file that lands while the look is up is read again (the compiler keeps a call by its arguments).
function cardOf(request: AltLookRequest, pictures: Pictures): PreviewCard {
  return { code: request.picture, name: pictures.nameOf(request.picture), source: pictures.picture(request.picture), landscape: request.landscape };
}

function AltLook({ request, pictures }: { request: AltLookRequest; pictures: Pictures }) {
  const s = useUiScale();
  const t = useTableTokens();
  const scale = useMotionScale();
  const progress = useSharedValue(scale === 0 ? 1 : 0);
  useEffect(() => {
    progress.set(scale === 0 ? 1 : withTiming(1, timing(MOTION.menuEnter, scale)));
  }, [progress, scale]);
  const fade = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const size = altLookSize(request.bounds, request.landscape, s);
  const box = altLookPlace({ anchor: request.anchor, pointer: request.pointer, bounds: request.bounds, size, gap: ALT_LOOK_GAP * s, margin: ALT_LOOK_MARGIN * s });
  const card = cardOf(request, pictures);
  return (
    <Animated.View
      testID="alt-look"
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[{ position: FIXED, left: box.x, top: box.y, width: box.w, height: box.h, zIndex: PREVIEW_Z, overflow: "hidden", borderRadius: card.source ? 0 : cardCorner(box.w, box.h), backgroundColor: card.source ? "transparent" : t.cardPaper }, fade]}
    >
      <PreviewPicture card={card} width={box.w} height={box.h} imageKey={`alt-look:${request.picture}`} />
    </Animated.View>
  );
}

/** The look, or nothing while Alt is not held over a card. */
export function AltLookLayer(pictures: Pictures) {
  const request = useStore(altLookStore, (state) => state.request);
  return request ? <AltLook request={request} pictures={pictures} /> : null;
}
