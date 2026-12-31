// The table's top bar pieces: the threat rings, and the mark beside a log line (the phase rail is phase-rail.tsx). These are React Native
// text with testIDs, so tests can read them; card pictures stay on the canvas (docs/design-system-table.md). Phase
// changes animate with Reanimated, never gate a rule, and snap under reduced motion. Nothing here holds a number the engine
// did not compute.
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";

// Split by platform (Skia on a phone, CSS on the web), so imported without its extension.
import { ArcRing } from "../../ui/arc-ring";
import { useFocusRing } from "../../ui/focus-ring.ts";
import { DELTA_MS, DIAL, ThreatDial } from "./threat-dial.tsx";
import { GameIcon } from "../../ui/game-icon.tsx";
import type { IconName } from "../../ui/icon-map.ts";
import type { LogMark } from "../store/log/log.ts";
import { layoutAnim, springConfig, timing, useMotionScale } from "../../ui/motion-run.ts";
import { MOTION, SHAPE } from "../../ui/motion-tokens.ts";
import { HEADING_HINT, headingArcs, headingDelta, headingDeltaWords, headingLook, headingWords, type HeadingStep } from "../dream-chaser/heading.ts";
import type { DialRole } from "../store/peek.ts";
import type { SeatThreat } from "../store/selectors.ts";
import { withAlphaHex } from "../../ui/tokens.ts";
import { badgeFoot, HEADING_BADGE_OVER, HEADING_LABEL_W } from "./top-bar-layout.ts";
import { touch, useUiScale } from "../../ui/ui-scale.ts";
import { useTableTokens } from "../../ui/use-table-tokens.ts";
import { Text } from "../../ui/text.tsx";

/**
 * The threat dial of the top bar (`compact`): a round dial, the number alone in Marcellus SC on a dark disc, ringed by
 * an arc of threat red that fills toward 50, the elimination level, with a tick at each staging enemy's engagement cost. It warms near elimination,
 * pops when the number changes, and shows the change ("−6" in accent when it fell, "+2" in threat red when it rose) for three
 * seconds; reduced motion keeps it still. `elimination` false (Life) drops the meter and the levels. Elsewhere, a ring with
 * its label under it. The reducer is the only writer of the number.
 */
export function ThreatRing({
  threat,
  label,
  testID,
  icon = "threat",
  compact = false,
  captioned = false,
  short,
  captionDanger,
  brief,
  accessibilityName,
  spokenWord,
  role = null,
  hint = null,
  elimination = true,
  ticks = [],
  ring = null,
  ringMark = "oneRing",
  limit,
  eliminates,
  filled,
  limitWords,
  goal,
  warn,
  note,
  notch,
  word,
  current,
  voiced,
  onPress,
  onHold,
  holdLabel,
}: {
  threat: SeatThreat;
  label: string;
  testID?: string;
  icon?: IconName | null;
  compact?: boolean;
  // A compact dial moves its name from beside the ring to a caption over the ring's foot while the bar's dials would scroll with the names beside them (the scenario dials: `captioned` in table/top-bar.tsx; `dialZones`).
  captioned?: boolean;
  // The caption's name when the label is too long for it (`captionOf`, play/chrome/top-bar-layout.ts); `captionDanger` paints it in the danger tone.
  short?: string;
  captionDanger?: boolean;
  // The words of a held ally (`ring`) are heard and not drawn: a dial of the table that shows both players has no room beside it (both-players/half-dials.tsx).
  brief?: boolean;
  // What a screen reader says for a short label ("P1" reads "Player 1 threat").
  accessibilityName?: string;
  // A seat's threat dial speaks its number first, as it is drawn ("Threat 20, P1, acting"; peek.ts, dialSpeech): the word before the number.
  // Other dials say their name and the number.
  spokenWord?: string;
  // How the dial reads in two-handed play (peek.ts, `seatDial`). "acting", the seat the engine is asking: a gold ring and its label on a gold pill, and the dial pulses
  // when the engine turns to it. "viewing", the seat the player is peeking at, which is not the one the table goes back to: a bone ring round the dial
  // and a small eye mark. "both", the seat asked while an online player looks at it. All are in the screen reader's name. null: neither, and every dial of a solo game.
  role?: DialRole;
  // What a tap does when it is not the threat panel ("Shows Player 2's cards"); null keeps the panel's hint.
  hint?: string | null;
  elimination?: boolean;
  // The engagement costs of the enemies in staging, marked on the meter (rr.engagement-check): those the threat has reached
  // engage at the checks.
  ticks?: readonly number[];
  // The seat that holds the Ring-bearer facedown: a small Ring mark beside its label, and these words in its accessibility label.
  ring?: string | null;
  // The mark beside the label when `ring` is set: the One Ring (the Ring-bearer facedown), a hero (the prisoner), an ally (an ally an enemy holds: its words, `ring`, are also drawn under the label).
  ringMark?: "oneRing" | "hero" | "ally";
  // The number at which the players lose, when it is not the elimination level (the pursuit dial, 30): the meter fills toward it, the dial warms near it, and the reader hears it. Needs `elimination`.
  limit?: number;
  // The limit is the elimination level of a Dire quest (99, mec113.dire): the reader hears "near elimination", not "near the limit".
  eliminates?: boolean;
  // The number the ring fills with when it is not the disc's: Saruman's gate shows his hit points left on the disc and fills the ring with the damage toward his hit points (`limit`).
  filled?: number;
  // What a screen reader hears of the limit ("the players lose at 30" when absent): the Defense dial's limit advances the stage instead (fortress.ts).
  limitWords?: string;
  // The limit is the players' way out, not a loss (the Defense dial): the ring fills toward it in the accent, and the dial never warms or says "near the limit".
  goal?: boolean;
  // A dial that warns by its own rule (a hand count of 1 or 0 on The Voice of Saruman, 143080:B:3): its level warms the dial as the elimination dial does, and these words are heard in place of "near elimination".
  warn?: { level: "near" | "critical"; words: string };
  // What a screen reader hears after the number and the limit: what the number is (Saruman's hit points left, the win gate).
  note?: string;
  // A threat value the ring marks with a short radial bar (the starting level stage 2B of The Passing of the Grey Company keeps the threat above), distinct from the engagement-cost dots.
  notch?: number;
  // The disc says this word in place of the number (the Day and Night dial: "Day"); the number only makes the dial pop when it changes, and no change badge is drawn.
  word?: string;
  // The dial of the stage the quest is at among several in play together (The Battle of Five Armies): an accent ring round it, so the mark needs no word. Its words are in `note`.
  current?: boolean;
  // A seat's threat dial: a change plays the threat's sound (threatSound). The other dials are silent.
  voiced?: boolean;
  // A tap opens the threat panel (each enemy's cost against the threat), or peeks at the seat (a dial that is not shown).
  onPress?: () => void;
  // A long press on a seat's dial at an online table: Point at it (threat-dial.tsx).
  onHold?: () => void;
  /** The words of the hold action for a screen reader, naming the dial ("Point at your threat dial"). */
  holdLabel?: string;
}) {
  const s = useUiScale();
  const id = testID ?? `threat-${threat.seat}`;
  if (compact) {
    return (
      <ThreatDial
        threat={threat}
        label={label}
        id={id}
        icon={icon}
        name={accessibilityName ?? label}
        spokenWord={spokenWord}
        role={role}
        hint={hint}
        elimination={elimination}
        ticks={ticks}
        ring={ring}
        ringMark={ringMark}
        limit={limit}
        eliminates={eliminates}
        filled={filled}
        limitWords={limitWords}
        goal={goal}
        warn={warn}
        note={note}
        notch={notch}
        word={word}
        current={current}
        voiced={voiced}
        captioned={captioned}
        short={short}
        captionDanger={captionDanger}
        brief={brief}
        onPress={onPress}
        onHold={onHold}
        holdLabel={holdLabel}
      />
    );
  }
  return (
    <View testID={id} accessible accessibilityLabel={`${label} ${threat.threat}`} className="items-center">
      <View className="h-12 w-12 items-center justify-center rounded-control">
        <Text testID={`${id}-value`} className="font-display text-title text-bone">
          {String(threat.threat)}
        </Text>
      </View>
      <View className="mt-0.5 flex-row items-center gap-1">
        {icon ? <GameIcon name={icon} size={12 * s} tint="muted" /> : null}
        <Text className="text-label text-muted">{label}</Text>
      </View>
    </View>
  );
}

/**
 * The Heading dial of the top bar (dcce.heading), while the Heading card is in play: the Life dial's frame (46 pt, no number), the current step's icon in the disc, and a ring of four
 * quarter arcs lit clockwise from the top (Sun four, Cloud three, Rain two, Storm one). Sun is the accent, Cloud and Rain bone, Storm threat red on a filled disc; the icon's shape and the
 * arcs carry the step without the colour. A shift pops the dial as the threat dial pops and says the change for three seconds ("Toward Sun", "Toward Storm"); reduced motion keeps it still and
 * shows the badge. A tap opens the Heading card's preview and never changes the dial. The engine owns the step. `compact` (the bar scrolls) drops the "Heading" word, which the spoken label keeps,
 * and lays the badge under the disc; otherwise the label column is as wide as its widest word, so the dial's width never moves.
 */
export function HeadingDial({ step, compact = false, onPress }: { step: HeadingStep; compact?: boolean; onPress?: () => void }) {
  const speed = useMotionScale();
  const t = useTableTokens();
  const s = useUiScale();
  const ring = useFocusRing();
  const badge = useMemo(() => ({ in: layoutAnim(FadeIn, MOTION.threatBadgeIn, speed), out: layoutAnim(FadeOut, MOTION.threatBadgeOut, speed) }), [speed]);
  const look = headingLook(step);
  const color = t[look.tone];
  const seen = useRef(step);
  const [change, setChange] = useState<{ before: HeadingStep; after: HeadingStep; at: number } | null>(null);
  const scale = useSharedValue(1);
  useEffect(() => {
    const before = seen.current;
    seen.current = step;
    if (before === step) return;
    setChange({ before, after: step, at: Date.now() });
    if (speed > 0) scale.set(withSequence(withTiming(SHAPE.dialPop, timing(MOTION.dialPopRise, speed)), withSpring(1, springConfig(MOTION.dialPopSettle, speed))));
  }, [step, speed, scale]);
  useEffect(() => {
    if (!change) return;
    const timer = setTimeout(() => setChange(null), DELTA_MS);
    return () => clearTimeout(timer);
  }, [change]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const delta = change ? headingDelta(change.before, change.after) : null;
  const deltaWords = change ? headingDeltaWords(change.before, change.after) : null;
  const words = `${headingWords(step)}${deltaWords ? `. ${deltaWords}` : ""}`;
  const badgeOf = delta ? (
    <Animated.View key={change?.at} entering={badge.in} exiting={badge.out} style={{ borderRadius: 999, paddingHorizontal: (compact ? 4 : 6) * s, backgroundColor: withAlphaHex(delta.towardSun ? t.accent : t.threat, 0.22) }}>
      <Text testID="heading-delta" numberOfLines={1} className="font-display text-label text-bone">
        {delta.text}
      </Text>
    </Animated.View>
  ) : null;
  return (
    <Pressable
      {...ring.props}
      disabled={!onPress}
      onPress={onPress}
      accessible
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={words}
      accessibilityHint={onPress ? HEADING_HINT : undefined}
      style={{ minHeight: touch(s, 44), borderRadius: 999, ...ring.style }}
    >
      {/* The surface is a view inside: NativeWind replaces a style function on a Pressable with an empty style on the phone. */}
      {({ pressed }) => (
        <View style={{ flexGrow: 1, flexDirection: "row", alignItems: "center", gap: 6 * s, paddingHorizontal: 4 * s, borderRadius: 999, backgroundColor: pressed ? withAlphaHex(t.bone, 0.12) : "transparent" }}>
          <Animated.View style={pop}>
            <View testID="heading" style={{ width: DIAL * s, height: DIAL * s, borderRadius: (DIAL / 2) * s }}>
              <ArcRing size={DIAL * s} stroke={4 * s} parts={headingArcs(step, color)} track={withAlphaHex(t.bone, 0.16)}>
                <View className="items-center justify-center" style={{ width: (DIAL - 8) * s, height: (DIAL - 8) * s, borderRadius: ((DIAL - 8) / 2) * s, backgroundColor: look.filled ? t.threat : t.night }}>
                  <GameIcon name={look.icon} size={22 * s} tint={look.filled ? "onThreat" : look.tone} />
                </View>
              </ArcRing>
            </View>
            {/* The step's word, clear text a flow reads (as rail-current is); the icon and the arcs are what the player sees. */}
            <Text testID="heading-value" numberOfLines={1} pointerEvents="none" className="text-micro" style={{ position: "absolute", color: "transparent", lineHeight: 14 * s }}>
              {look.word}
            </Text>
          </Animated.View>
          {compact ? (
            // The badge lies over the disc's foot, centred, and reaches into the gap either side (HEADING_BADGE_OVER); it takes no touch.
            delta ? (
              <View pointerEvents="none" style={{ position: "absolute", zIndex: 1, bottom: -badgeFoot(s), left: (4 - HEADING_BADGE_OVER) * s, width: (DIAL + 2 * HEADING_BADGE_OVER) * s, alignItems: "center" }}>
                {badgeOf}
              </View>
            ) : null
          ) : (
            <View style={{ minWidth: HEADING_LABEL_W * s }}>
              <Text className="text-label text-muted">{look.label}</Text>
            </View>
          )}
          {/* Under the label, over what lies below, ending inside the bar's foot (badgeFoot); it takes no room, so the dial's row keeps its height. */}
          {!compact && delta ? (
            <View pointerEvents="none" style={{ position: "absolute", zIndex: 1, bottom: -badgeFoot(s), left: (4 + DIAL + 6) * s }}>
              {badgeOf}
            </View>
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

/** A log or banner line's mark: the game icon for threat, willpower, attack and defense, the token art for damage, progress, resources. */
export function LineMark({ mark, tint = "ink", size }: { mark: LogMark; tint?: "ink" | "bone"; size?: number }) {
  const s = useUiScale();
  // The default is Medium's 16 times the UI scale; a caller that passes a size has scaled it.
  if (size == null) size = 16 * s;
  if (!mark) return <View style={{ width: size }} />;
  if (mark === "threat" || mark === "willpower" || mark === "attack" || mark === "defense") return <GameIcon name={mark} size={size} tint={tint} />;
  return <GameIcon name={mark} size={size} />;
}
