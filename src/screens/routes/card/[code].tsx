import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import { StyleSheet, View, type LayoutChangeEvent } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { BodyText, Chip, NavBar, Screen, ScreenScroll, ScreenTitle } from "../../kit/chrome";
import { CardFacts, CardName, CardPicture, DeckUse, useCardRow } from "../../pool/card-detail";
import { copiesLine } from "../../pool/card-copies";
import { CardSideSwitch, useCardSide } from "../../pool/card-side";
import { useListPreview } from "../../pool/list-preview";
import { CARD_SPREAD, cardSpread, pictureMaxWidth, type PicturePane } from "../../pool/card-picture";
import { DECORATIVE_ALT } from "../../../ui/decorative";
import { useWords } from "../../../ui/words";
import { cachePolicyFor } from "../../../ui/image-cache";
import { nightFade } from "../../../ui/surfaces";
import { useTableTokens } from "../../../ui/use-table-tokens";
import { routeCode } from "../../nav/route-code";
import { useArtGround } from "../../art/art";
import { goBack } from "../../nav/go-back";
import { useUiScale } from "../../../ui/ui-scale";
import { useSizeClass } from "../../../ui/use-size-class";
import { PANE_GAP, measuredWidth } from "../../../ui/size-class";

function clampPan(value: number, size: number, nextScale: number): number {
  "worklet";
  const limit = ((nextScale - 1) * size) / 2;
  return Math.min(limit, Math.max(-limit, value));
}

// Pinch and pan zoom the picture; a tap opens the long-press preview (`onTap`), and a screen reader opens it with its activate action.
function Zoomable({ children, width, height, label, onTap }: { children: ReactNode; width: number; height: number; label: string; onTap: () => void }) {
  const w = useWords();
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);
  const pinch = Gesture.Pinch()
    .onUpdate((event) => {
      const next = Math.min(4, Math.max(1, savedScale.value * event.scale));
      scale.value = next;
      translateX.value = clampPan(translateX.value, width, next);
      translateY.value = clampPan(translateY.value, height, next);
    })
    .onEnd(() => {
      savedScale.value = scale.value;
      savedX.value = translateX.value;
      savedY.value = translateY.value;
    });
  const pan = Gesture.Pan()
    .manualActivation(true)
    .onTouchesMove((_event, state) => {
      if (scale.value > 1) state.activate();
      else state.fail();
    })
    .onUpdate((event) => {
      translateX.value = clampPan(savedX.value + event.translationX, width, scale.value);
      translateY.value = clampPan(savedY.value + event.translationY, height, scale.value);
    })
    .onEnd(() => {
      savedX.value = translateX.value;
      savedY.value = translateY.value;
    });
  const tap = Gesture.Tap().onEnd((_event, success) => {
    if (success) scheduleOnRN(onTap);
  });
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }, { translateY: translateY.value }, { scale: scale.value }],
  }));
  return (
    <GestureDetector gesture={Gesture.Simultaneous(pinch, pan, tap)}>
      <Animated.View
        testID="card-picture-tap"
        accessible
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={w.a11yShowsCardLarge}
        accessibilityActions={[{ name: "activate" }]}
        onAccessibilityAction={onTap}
        style={[{ width, height }, animatedStyle]}
      >
        {children}
      </Animated.View>
    </GestureDetector>
  );
}

export default function CardScreen() {
  const t = useTableTokens();
  const w = useWords();
  const art = useArtGround();
  const s = useUiScale();
  const router = useRouter();
  const params = useLocalSearchParams<{ code: string; side?: string; copies?: string; copiesIn?: string }>();
  const code = routeCode(params.code);
  const { size, width: windowWidth } = useSizeClass();
  const insets = useSafeAreaInsets();
  // Expanded: the picture and the details stand side by side in a spread, measured, and the picture is sized by its height.
  const [spread, setSpread] = useState<PicturePane | null>(null);
  const row = useCardRow(code);
  // A two-sided card shows one side at a time (card-side.tsx). `side=B` (the Spend XP rows of a card with an Upgraded side) opens it on side B.
  const { twoSided, side, setSide, shown, words, picture: shownPicture } = useCardSide(row, routeCode(params.side) === "B" ? "B" : "A");
  // A tap on the picture opens it large, as a long press does in a list, on the side shown with the other in its strip; Details is left
  // out, since this is the card's screen.
  const preview = useListPreview({ details: false });
  const { preview: previewSource, intrinsic } = shownPicture;
  const openLarge = () => {
    if (!code) return;
    if (side === "B") preview.openSides([{ code, side: "B" }, { code, side: "A" }]);
    else preview.openCode(code);
  };
  // A quest card is printed sideways.
  const landscape = intrinsic != null && intrinsic.height < intrinsic.width;
  const columns = size === "expanded" && spread ? cardSpread(spread.width, spread.height, s, landscape) : null;
  const maxWidth = size === "expanded" ? (columns?.picture ?? null) : pictureMaxWidth(size, windowWidth, s, null, landscape);
  // Beside the picture the name starts where its text does.
  const align = size === "expanded" ? "start" : undefined;

  if (!code) throw new Error("Missing route code");

  const picture =
    shown && previewSource && intrinsic && maxWidth != null ? (
      <CardPicture row={words ? { ...shown, name: words.name } : shown} preview={previewSource} intrinsic={intrinsic} width={maxWidth} wrap={(image, box) => (
          <Zoomable width={box.width} height={box.height} label={words?.name ?? shown.name} onTap={openLarge}>
            {image}
          </Zoomable>
        )}
      />
    ) : null;
  // The table counted the copies of the title it opened, so a side B with a title of its own (Storm the Castle, 22161) does not wear the count.
  const counted = shown?.name === row?.name;
  const details = row && shown ? (
    <>
      {twoSided ? <CardSideSwitch side={side} onSide={setSide} align={align} /> : null}
      <CardName row={shown} words={words} align={align} copies={counted ? copiesLine(params, w) : null} />
      <CardFacts row={shown} words={words} noteUnapplied={side === "A"} align={align} />
      <DeckUse code={row.code} />
    </>
  ) : (
    <View className="items-center">
      <ScreenTitle>{w.plCard}</ScreenTitle>
      <BodyText className="mt-6 text-center">{w.plNotInCatalog({ code })}</BodyText>
    </View>
  );

  return (
    <Screen
      scene="calm"
      art={
        // The card's own picture, blurred and darkened, as the light behind it: each card sets its own mood. Drawn once, on the
        // scene's art layer, where Light can multiply it onto the ground.
        previewSource ? (
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { height: 560 * s, ...art.blend }]}>
            <Image source={previewSource} cachePolicy={cachePolicyFor(previewSource)} contentFit="cover" blurRadius={30} accessible={false} accessibilityLabel={DECORATIVE_ALT} style={{ width: "100%", height: 560 * s, opacity: 0.4 }} />
            <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, ...nightFade(0.1, 1, art.ground, t) }} />
          </View>
        ) : undefined
      }
    >
      <NavBar
        backTestID="back"
        onBack={() => goBack(router, "/cards")}
        right={row?.name ? <Chip label={row.code} tone="faint" /> : undefined}
      />
      {size === "expanded" && row && previewSource ? (
        <View
          testID="card-panes"
          className="min-h-0 w-full flex-1 flex-row"
          style={{ maxWidth: CARD_SPREAD * s, gap: PANE_GAP * s }}
          onLayout={(event: LayoutChangeEvent) => {
            const { width, height: outer } = event.nativeEvent.layout;
            setSpread((current) => {
              const next = { width: measuredWidth(current?.width ?? 0, width), height: measuredWidth(current?.height ?? 0, outer - insets.bottom) };
              return current && current.width === next.width && current.height === next.height ? current : next;
            });
          }}
        >
          {columns ? (
            <>
              <View testID="card-picture-pane" style={{ width: columns.picture, paddingBottom: insets.bottom }}>
                {picture}
              </View>
              <View className="min-h-0" style={{ width: columns.details }}>
                <ScreenScroll top={0}>
                  {details}
                  <View className="pb-safe" />
                </ScreenScroll>
              </View>
            </>
          ) : null}
        </View>
      ) : (
        <ScreenScroll top={16} max="readable">
          {picture}
          <View className="mt-6" />
          {details}
          <View className="pb-safe" />
        </ScreenScroll>
      )}
      {preview.overlay}
    </Screen>
  );
}
