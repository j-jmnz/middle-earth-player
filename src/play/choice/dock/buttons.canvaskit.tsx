// The dock's buttons on the web and the desktop: the phone's buttons.tsx (metro.config.js serves this copy in its place on the web platform only; scripts/checks/web-copies.test.ts
// holds it to the phone's file but for the edits it lists), with Space for the primary and 1 to 9 for the other answers, each wearing its key (web/dock-keys.tsx;
// docs/design-system-table.md, Pointer and keys).
// The buttons that answer the open moment, in the dock (docs/design-system.md,
// Table, Two taps). One filled capsule always sits in the same place: the confirm of what is picked, or Pass when nothing is.
// A button that sends an intent with nothing picked arms on its first tap: the line above the buttons says what the second
// tap does and a bar runs down under it; the second tap sends, and the bar running out, another button, or a new pick puts
// it back. Arming changes no button's size, so the second tap lands where the first did. The parent keys this component on
// the moment and the pick, so nothing stays armed into the next one.
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { useWindowDimensions, View } from "react-native";
import { useStore } from "zustand";
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { armedRoom, armedSaid, armMs, BAR_DENSE_PX, BAR_PX, dockArmedLines, LINE_PX, quietLabel, waitingLine } from "./armed-room.ts";
import { MORE_ID } from "./extras.ts";
import { pausedFor } from "./phase-pause.ts";
import { useArmReport } from "./use-arm-report.ts";
import { RING_OFFSET, RING_WIDTH } from "../../../ui/focus-ring-style.ts";
import { tickArmed } from "../../../ui/haptics.ts";
import { playSound } from "../../../ui/sound/sound.ts";
import { armBarEasing, useMotionScale } from "../../../ui/motion-run.ts";
import { useScreenReader } from "../../../ui/screen-reader.ts";
import { tableSettings } from "../../../ui/table-settings.ts";
import { PrimaryButton, SecondaryButton, TextButton } from "../../../ui/buttons.tsx";
import { SkipMark } from "../../../ui/pauses/marks.tsx";
import { STEPPED_BACK_OPACITY } from "../../../ui/surfaces.ts";
import { revealWaitStore } from "../../motion/reveal-wait-store.ts";
import { primaryReady, type Dock, type DockButton } from "../table-choice.ts";
import { useUiScale } from "../../../ui/ui-scale.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { Text } from "../../../ui/text.tsx";
import { useWords, wordsNow } from "../../../ui/words/index.ts";
import { announce } from "../../../ui/announce.ts";
import { buttonKey } from "../../../ui/web/table-shortcuts.ts";
import { KeyHint, useDockKeys } from "./web/dock-keys.tsx";

// How long an armed button waits for its second tap is the Confirming choices setting (armed-room.ts, armMs): Standard is longer while a screen
// reader speaks, and No limit waits for another button, a new pick or a new moment, the bar drawn full and still. That is a timer, not a
// motion token: the bar only shows it running out, on the linear curve of src/ui/motion-tokens.ts, and does not run under reduced motion
// (the line says it). Quick does not shorten it: the second tap's window stays the same.

// The mark of the run to the next pause, before its word and in its colour (ui/pauses/marks.tsx).
const skipMark = (color: string) => <SkipMark color={color} />;

// The More pill (`dock-more-actions`) folds the quiet pills behind a popover; it is not the "i" pill (`dock-more`) that opens the
// dock's folded note lines (table-dock.tsx). `row`: its words as a row of that popover, where there is room for more of them.
export type DockExtra = { label: string; row?: string; testID: string; onPress: () => void; accessibilityLabel?: string; accessibilityHint?: string };

export function DockButtons({
  dock,
  extras = [],
  more = [],
  aidsFolded = false,
  onMore,
  picked = null,
  dense = false,
  chars,
  onButton,
  onArm,
}: {
  dock: Dock;
  extras?: readonly DockExtra[];
  // The quiet pills folded behind the More pill (dock/extras.ts, dockPills), and what the pill does: it reports the screen y of its foot.
  more?: readonly DockExtra[];
  // The reading aids are all behind More because the room is short at a larger text size (dock/extras.ts, foldAids): the More pill then
  // sits on the answers' row and the aids' row is not drawn.
  aidsFolded?: boolean;
  onMore?: (foot: number) => void;
  // What is picked, in words: no line on the dock says it (the cards wear their marks, the primary's verb counts them), so a
  // screen reader hears it in the primary's hint.
  picked?: string | null;
  // A short phone (under 400 pt tall): tighter rows, the armed line without its lead-in when that saves a line (dock/budget.ts).
  dense?: boolean;
  // The characters a label line holds at the dock's measured width (dock/budget.ts, labelChars); the estimate when not measured.
  chars?: number;
  onButton: (button: DockButton) => void;
  // An online table hears which button is armed, or null (dock/use-arm-report.ts).
  onArm?: (button: DockButton | null) => void;
}) {
  const t = useTableTokens();
  const s = useUiScale();
  const w = useWords();
  const text = useWindowDimensions().fontScale;
  const moreRef = useRef<ComponentRef<typeof View>>(null);
  const [armed, setArmed] = useState<string | null>(null);
  // A keyboard holds focus on the primary: on a dense dock its ring (the width and its offset) would lie over the armed bar, so the bar moves up.
  const [primaryFocus, setPrimaryFocus] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // When this moment came onto the dock (the parent keys this component on it), for the phase pause (phase-pause.ts).
  const shownAt = useRef(0);
  useEffect(() => {
    shownAt.current = Date.now();
  }, []);
  const left = useSharedValue(1);
  const animates = useMotionScale() > 0;
  // The wait follows the real reader (it speaks the line), not the Show the table as a list setting.
  const reader = useScreenReader();
  const confirmTime = useStore(tableSettings, (state) => state.settings.confirmTime);
  // The arm timer and the bar running down stop with the dock.
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      cancelAnimation(left);
    },
    [left],
  );
  // A revealed card waits for its Continue: a tap on an answer sends nothing, so it never ends the run under the card (motion/reveal-wait-store.ts).
  const cardWaits = useStore(revealWaitStore, (state) => state.next != null);
  const press = (button: DockButton) => {
    if (cardWaits || dock.held === true || pausedFor(button, shownAt.current, Date.now())) return;
    if (timer.current) clearTimeout(timer.current);
    if (button.arm && armed !== button.testID) {
      setArmed(button.testID);
      const wait = armMs(confirmTime, reader);
      left.set(1);
      if (wait != null) {
        if (animates) left.set(withTiming(0, { duration: wait, easing: armBarEasing }));
        timer.current = setTimeout(() => setArmed(null), wait);
      }
      tickArmed();
      playSound("ui.select");
      // A screen reader hears what the second tap does, the loss a caution names included.
      announce(button.armed ?? wordsNow().a11yTapAgain({ label: button.label }));
      return;
    }
    setArmed(null);
    onButton(button);
  };
  // Space and 1 to 9 run the same press (web/dock-keys.tsx).
  const keysHere = useDockKeys(dock, press);
  const extra = (handler: () => void) => () => {
    if (timer.current) clearTimeout(timer.current);
    setArmed(null);
    handler();
  };
  // More folds the quiet pills: it reports where its foot is, so the popover sits level with it.
  const pressMore = () => {
    if (timer.current) clearTimeout(timer.current);
    setArmed(null);
    moreRef.current?.measureInWindow((_x, y, _w, height) => onMore?.(Math.round(y + height)));
  };
  const bar = useAnimatedStyle(() => ({ width: `${Math.round(left.get() * 100)}%` }));
  const primary = dock.primary;
  const hints = [picked ? w.dockPickedHint({ picked }) : null, primary?.arm ? w.dockTapTwice : dock.single && !dock.quiet ? w.dockSendsAtOnce : null].filter(Boolean).join(". ");
  // A quiet dock draws no line over the primary, so the button's own words say what it waits for (a browser reads no accessibilityHint).
  const primaryLabel = quietLabel(dock, w);
  const primaryHint = cardWaits ? w.dockAfterReveal : hints === "" ? undefined : hints;
  const ready = primaryReady(dock) && !cardWaits;
  const armedButton = [primary, ...dock.secondary].find((button) => button?.testID === armed) ?? null;
  useArmReport(armedButton, onArm);
  const said = armedButton ? armedSaid(armedButton, dense, chars, w) : waitingLine(dock, w);
  const line = cardWaits ? w.dockAfterReveal : said;
  // An armed answer that ends the phase says so in gold, its line and its bar alike. The run to the next pause is lit while it is armed, and the
  // primary beside it dims, so the line above reads as that button's (docs/design-system-table.md, Two taps).
  const armedGold = armedButton?.reach === "phase";
  const runArmed = armedButton?.reach === "run";
  const armedColor = armedGold ? t.phase : t.accent;
  // The room holds the longest thing this moment's buttons can say when armed, in full, so arming moves nothing (armed-room.ts).
  const lines = dockArmedLines(dock, dense, chars, w);
  const inline = aidsFolded && more.length > 0;
  const moreButton =
    more.length > 0 ? (
      <View ref={moreRef} collapsable={false}>
        <TextButton
          label={w.dockMore}
          testID={MORE_ID}
          small
          tight={dense}
          tone="muted"
          accessibilityHint={w.a11yListsItems({ items: more.map((item) => item.accessibilityLabel ?? item.label).join(", ") })}
          onPress={pressMore}
        />
      </View>
    ) : null;
  return (
    <View className={dense ? "gap-0" : "gap-0.5"}>
      {/* The armed line, always held: what the armed button's second tap does (a caution names the loss in full), or what the
          primary waits for; the bar that runs down has its own 4 pt under the text (the bar at the top of it, 2 pt clear above the primary). Arming moves nothing. */}
      <View style={{ height: armedRoom(lines, dense, s, text), transform: [{ translateY: dense && armedButton && primaryFocus ? -(RING_WIDTH + RING_OFFSET) * s : 0 }] }}>
        {/* A fixed slot: the armed line keeps the lines this moment's longest caution takes (numberOfLines {lines}), each as tall as the phone's text size makes it. */}
        <View style={{ height: lines * LINE_PX * s * text, justifyContent: "flex-end" }}>
          {line ? (
            <Text testID={cardWaits ? "dock-after-reveal" : armedButton ? `${armedButton.testID}-armed` : dock.why ? "sheet-why" : "dock-only"} numberOfLines={lines} accessibilityLabel={armedButton ? (armedButton.armed ?? w.a11yTapAgain({ label: armedButton.label })) : undefined} className={`text-center text-label ${armedButton ? "text-accent" : "text-muted"}`} style={armedGold ? { color: armedColor } : undefined}>
              {line}
            </Text>
          ) : null}
        </View>
        {armedButton ? (
          <View pointerEvents="none" style={{ height: (dense ? BAR_DENSE_PX : BAR_PX) * s, justifyContent: "flex-start", alignItems: "center" }}>
            <Animated.View style={[{ height: 2 * s, backgroundColor: armedColor }, bar]} />
          </View>
        ) : null}
      </View>
      {primary ? (
        <View style={runArmed ? { opacity: STEPPED_BACK_OPACITY } : undefined}>
          <KeyHint label={ready ? (w.shortcutKeys.space ?? null) : null} here={keysHere} word={primary.label}>
            <PrimaryButton
              label={primary.label}
              testID={primary.testID}
              dock
              tone={primary.reach ? "phase" : "accent"}
              compact={dense}
              disabled={!ready}
              accessibilityLabel={primaryLabel}
              accessibilityHint={primaryHint}
              onFocusChange={setPrimaryFocus}
              onPress={() => press(primary)}
            />
          </KeyHint>
        </View>
      ) : null}
      {/* The other answers are secondary capsules on a row of their own; the reading aids are text buttons with small muted words on
          one row under it (Undo, Read), which wraps if a third shows; folded behind More (`aidsFolded`) they leave that row and More joins this one. */}
      {dock.secondary.length > 0 || inline ? (
        <View className="flex-row flex-wrap items-center justify-center gap-2" style={{ marginTop: (dense ? 4 : 6) * s }}>
          {dock.secondary.map((button, index) => (
            <KeyHint key={button.testID} label={buttonKey(index)} here={keysHere} corner dense={dense}>
              <SecondaryButton label={button.label} testID={button.testID} edged={button.reach === "run"} lit={button.reach === "run" && armed === button.testID} leading={button.reach === "run" && !dense ? skipMark : undefined} tight={dense} disabled={cardWaits || dock.held === true} accessibilityHint={button.arm ? w.dockTapTwice : undefined} onPress={() => press(button)} />
            </KeyHint>
          ))}
          {inline ? moreButton : null}
        </View>
      ) : null}
      {!inline && (extras.length > 0 || more.length > 0) ? (
        <View className="flex-row flex-wrap items-center justify-center gap-1" style={{ marginTop: (dense ? 2 : 4) * s }}>
          {extras.map((item) => (
            <TextButton key={item.testID} label={item.label} testID={item.testID} small tight={dense} tone="muted" accessibilityLabel={item.accessibilityLabel} accessibilityHint={item.accessibilityHint} onPress={extra(item.onPress)} />
          ))}
          {moreButton}
        </View>
      ) : null}
    </View>
  );
}
