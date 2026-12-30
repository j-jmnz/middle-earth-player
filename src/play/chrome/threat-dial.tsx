// The compact threat dial of the top bar: a round dial, the number alone on a dark disc ringed by the meter, with the change badge, the caption, the peek mark and the tap (table-chrome.tsx draws the wide ring and the Heading dial). Animations never gate a rule and snap under reduced
// motion. Nothing here holds a number the engine did not compute (docs/design-system-table.md).
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";

import { ArcRing } from "../../ui/arc-ring";
import { useFocusRing } from "../../ui/focus-ring.ts";
import { GameIcon } from "../../ui/game-icon.tsx";
import { ActingPill, ActingRing, WarnDot } from "./dials/acting-mark.tsx";
import { DialIcon } from "./dials/dial-icon.tsx";
import { FirstPlayerToken } from "./dials/first-player-token.tsx";
import type { IconName } from "../../ui/icon-map.ts";
import { layoutAnim, springConfig, timing, useMotionScale } from "../../ui/motion-run.ts";
import { MOTION, SHAPE } from "../../ui/motion-tokens.ts";
import { dialSpeech, isActing, isViewing, type DialRole } from "../store/peek.ts";
import type { SeatThreat } from "../store/selectors.ts";
import { threatDelta, threatDeltaWords, threatLevel, threatMeter, threatSound, type ThreatLevel } from "../readouts/threat-level.ts";
import { playSound } from "../../ui/sound/sound.ts";
import { withAlphaHex, type TableToken, type TableTokens } from "../../ui/tokens.ts";
import { badgeFoot, CAPTION_LINE, CAPTION_OVER, CAPTION_PAD, captionOf, CAPTION_TOKEN, CAPTION_TOKEN_GAP, CAPTION_TOKEN_PAD, DIAL_PAD, DIAL_SIZE, spacedSeatMark, TOKEN_SIZE, tokenCaption } from "./top-bar-layout.ts";
import { holdContextMenu, longPressA11y, mergeA11yActions } from "../../ui/long-press-action.ts";
import { shrinkFloor, textSize, touch, useUiScale } from "../../ui/ui-scale.ts";
import { useTableTokens } from "../../ui/use-table-tokens.ts";
import { Text } from "../../ui/text.tsx";
import { useWords } from "../../ui/words/index.ts";

// How long the change badge stays beside the dial; the banner and the log say it too.
export const DELTA_MS = 3000;
// The dial's diameter at Medium: a ring of threat red round a dark disc (docs/design-system-table.md).
export const DIAL = DIAL_SIZE;

// The dial's edge and fill at each level (threat-level.ts): threat red, tinted near elimination, solid when critical.
const dialOf = (t: TableTokens): Record<ThreatLevel, { edge: string; fill: string; meter: string }> => ({
  calm: { edge: t.threat, fill: t.night, meter: t.threat },
  near: { edge: t.danger, fill: t.night, meter: t.danger },
  critical: { edge: t.threatEdge, fill: t.threat, meter: t.onThreat },
});

const LEVELS: readonly ThreatLevel[] = ["calm", "near", "critical"];

// The dial's level and its colors (threat-level.ts). A dial that counts toward the elimination level or a limit that loses warms as it nears it; a goal dial (a way out) never warms; a dial that
// warns by its own rule (a hand of 1 or 0 on The Voice of Saruman) takes the worse of that level and its own. `own` is the level the number alone says.
function dialLook(t: TableTokens, dial: { threat: number; eliminated: boolean; elimination: boolean; goal: boolean; limit: number | undefined; warn: { level: "near" | "critical" } | undefined }) {
  const own: ThreatLevel = dial.elimination && !dial.goal ? threatLevel(dial.threat, dial.limit) : "calm";
  const level = dial.warn && LEVELS.indexOf(dial.warn.level) > LEVELS.indexOf(own) ? dial.warn.level : own;
  const look = dial.eliminated
    ? { edge: t.hairline, fill: t.night, meter: t.hairline }
    : dial.goal
      ? { edge: t.accent, fill: t.night, meter: t.accent }
      : dial.warn || dial.elimination
        ? dialOf(t)[level]
        : { edge: t.accent, fill: t.night, meter: t.accent };
  // The icon beside the number wears the ring's own meaning: a goal or a plain count in the accent (a vector icon; a raster token takes no tint), a seat that is out muted, the danger tint where the dial counts toward a loss, on the solid threat red once critical.
  const tint: TableToken = dial.eliminated ? "muted" : dial.goal || !(dial.warn || dial.elimination) ? "accent" : level === "critical" ? "onThreat" : "danger";
  return { own, level, look, tint };
}

export function ThreatDial({
  threat,
  label,
  id,
  icon,
  name,
  spokenWord,
  role,
  hint,
  elimination,
  ticks,
  ring,
  ringMark,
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
  captioned,
  short,
  captionDanger,
  brief,
  onPress,
  onHold,
  holdLabel,
}: {
  threat: SeatThreat;
  label: string;
  id: string;
  icon: IconName | null;
  name: string;
  spokenWord?: string;
  role: DialRole;
  hint: string | null;
  elimination: boolean;
  ticks: readonly number[];
  ring: string | null;
  ringMark: "oneRing" | "hero" | "ally";
  limit?: number;
  eliminates?: boolean;
  filled?: number;
  limitWords?: string;
  goal?: boolean;
  warn?: { level: "near" | "critical"; words: string };
  note?: string;
  notch?: number;
  word?: string;
  current?: boolean;
  // A seat's threat dial: a change plays the threat's sound (threatSound). The other dials are silent.
  voiced?: boolean;
  captioned?: boolean;
  short?: string;
  captionDanger?: boolean;
  brief?: boolean;
  onPress?: () => void;
  // An online table: a long press (a right click on the web, an action for a screen reader) opens the place menu on the seat's dial. The tap is the same.
  onHold?: () => void;
  /** The words of that action, naming the dial ("Point at your threat dial"). */
  holdLabel?: string;
}) {
  const speed = useMotionScale();
  const t = useTableTokens();
  const s = useUiScale();
  const { fontScale } = useWindowDimensions();
  const w = useWords();
  const focus = useFocusRing();
  const badge = useMemo(() => ({ in: layoutAnim(FadeIn, MOTION.threatBadgeIn, speed), out: layoutAnim(FadeOut, MOTION.threatBadgeOut, speed) }), [speed]);
  const { own, level, look, tint } = dialLook(t, { threat: filled ?? threat.threat, eliminated: threat.eliminated, elimination, goal: goal === true, limit, warn });
  // The change since the number last moved, shown beside the dial for DELTA_MS. A new change replaces it.
  const seen = useRef(threat.threat);
  const [change, setChange] = useState<{ before: number; after: number; at: number } | null>(null);
  const scale = useSharedValue(1);
  const voice = useEffectEvent((before: number, after: number) => {
    const sound = voiced === true ? threatSound(before, after, limit) : null;
    if (sound) playSound(sound);
  });
  useEffect(() => {
    const before = seen.current;
    seen.current = threat.threat;
    if (before === threat.threat) return;
    setChange({ before, after: threat.threat, at: Date.now() });
    voice(before, threat.threat);
    if (speed > 0) scale.set(withSequence(withTiming(SHAPE.dialPop, timing(MOTION.dialPopRise, speed)), withSpring(1, springConfig(MOTION.dialPopSettle, speed))));
  }, [threat.threat, speed, scale]);
  // The seat that is asked turns active in two-handed play, or takes the first player token: its dial pulses once (1 to 1.12 and back in the accent; from the gold ring out and back while it wears that).
  const active = isActing(role);
  const looked = isViewing(role);
  // The seat that acts wears the gold mark: the ring round its dial, and its label on the gold pill (a caption is a pill already, so it turns gold).
  const marked = active && !threat.eliminated;
  const wasActive = useRef(active);
  const first = threat.first === true;
  const wasFirst = useRef(first);
  const pulse = useSharedValue(0);
  useEffect(() => {
    const turned = active && !wasActive.current;
    const took = first && !wasFirst.current;
    wasActive.current = active;
    wasFirst.current = first;
    if ((!turned && !took) || speed === 0) return;
    pulse.set(withSequence(withTiming(1, timing(MOTION.seatPulseHalf, speed)), withTiming(0, timing(MOTION.seatPulseHalf, speed))));
  }, [active, first, speed, pulse]);
  const reach = marked ? SHAPE.seatPulseMarked : SHAPE.seatPulse;
  const ringStyle = useAnimatedStyle(() => ({ opacity: pulse.get(), transform: [{ scale: 1 + (reach - 1) * pulse.get() }] }));
  useEffect(() => {
    if (!change) return;
    const timer = setTimeout(() => setChange(null), DELTA_MS);
    return () => clearTimeout(timer);
  }, [change]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  // A seat that left the game wears the word "Out" on its dimmed dial, where a sighted player reads its number (the spoken label says "eliminated").
  const said = word ?? (threat.eliminated ? w.tbOut : undefined);
  // A dial whose one word is a plain number (the Time dial's "4") is a numeral like the threat's: it keeps the numeral's size and weight, not the word's.
  const shown = said != null && /^\d+$/.test(said) ? undefined : said;
  const numeral = shown == null ? (said ?? String(threat.threat)) : shown;
  // A seat that is out wears "Out" and no change: its threat no longer counts.
  const moved = change != null && word == null && !threat.eliminated;
  const delta = moved ? threatDelta(change.before, change.after) : null;
  const deltaWords = moved ? threatDeltaWords(name, change.before, change.after) : null;
  const caption = first ? tokenCaption(captionOf(label, short)) : captionOf(label, short);
  const warned = marked && captionDanger === true;
  const critical = level === "critical" && !threat.eliminated;
  const zero = numeral === "0" && shown == null;
  const valueColor = critical ? t.onThreat : t.depth === "light" ? t.bone : t.onThreat;
  // The words for a dial near its limit: its own warning first, then what the number alone says.
  const losesAtLimit = limit != null && eliminates !== true;
  const nearWords = own === "critical" ? (losesAtLimit ? ", near the limit" : ", near elimination") : "";
  const levelWords = warn ? `, ${warn.words}${nearWords}` : critical ? nearWords : "";
  // The glow, the track and the disc wash are threat red, or the accent on a dial that counts toward a goal.
  const hue = goal ? t.accent : t.threat;
  const engaging = ticks.filter((cost) => cost <= threat.threat).length;
  const tickWords = ticks.length === 0 ? "" : ticks.length === 1 ? `, the enemy in staging ${engaging === 1 ? "engages" : "does not engage"} at this threat` : `, ${engaging} of the ${ticks.length} enemies in staging engage at this threat`;
  // The dial is one control with one name (the change badge's words included), so Android gives it one focus stop.
  const dialWords = `${spokenWord ? dialSpeech(spokenWord, threat.threat, label, role, first) : `${name} ${word ?? threat.threat}`}${threat.eliminated ? ", eliminated" : levelWords}${note ? `, ${note}` : ""}${limit != null ? `, ${limitWords ?? `the players lose at ${limit}`}` : ""}${tickWords}${ring ? `. ${ring}` : ""}${deltaWords ? `. ${deltaWords}` : ""}`;
  const allyWords = ring != null && ringMark === "ally";
  const tapHint = onPress ? (hint ?? w.tbEngagementHint) : undefined;
  const value = (
    <Text testID={`${id}-value`} className="font-display" numberOfLines={shown == null ? undefined : 1} adjustsFontSizeToFit={shown != null} minimumFontScale={shrinkFloor(textSize(s, 12), fontScale, 0.6)} style={{ fontSize: shown == null ? 20 * s : textSize(s, 12), lineHeight: (shown == null ? 24 : 16) * s, color: valueColor }}>
      {numeral}
    </Text>
  );
  return (
    <Pressable
      {...focus.props}
      disabled={!onPress}
      onPress={onPress}
      accessible
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={dialWords}
      accessibilityHint={tapHint}
      onLongPress={onHold}
      delayLongPress={350}
      {...(onHold ? mergeA11yActions({ accessibilityHint: tapHint }, longPressA11y(holdLabel ?? w.tbPointAtDial, onHold)) : null)}
      {...holdContextMenu(onHold)}
      style={{ minHeight: touch(s, 44), borderRadius: 999, ...focus.style }}
    >
      {/* The surface is a view inside: NativeWind replaces a style function on a Pressable with an empty style on the phone. */}
      {({ pressed }) => (
        <View style={{ flexGrow: 1, flexDirection: "row", alignItems: "center", gap: 6 * s, paddingHorizontal: 4 * s, borderRadius: 999, backgroundColor: pressed ? withAlphaHex(t.bone, 0.12) : "transparent" }}>
          <Animated.View style={pop}>
            <View testID={id} style={{ width: DIAL * s, height: DIAL * s, borderRadius: (DIAL / 2) * s, boxShadow: threat.eliminated ? undefined : `0 0 22px ${withAlphaHex(hue, critical ? 0.6 : 0.4)}` }}>
              {/* The threat's share of 50, the elimination level, as an arc round the dial (rr.threat-elimination-level). */}
              <ArcRing size={DIAL * s} stroke={4 * s} parts={(elimination || limit != null) && !threat.eliminated ? [{ key: "threat", share: threatMeter(filled ?? threat.threat, limit), color: look.meter }] : []} track={withAlphaHex(hue, 0.16)}>
                <View
                  className="items-center justify-center"
                  style={{
                    width: (DIAL - 8) * s,
                    height: (DIAL - 8) * s,
                    borderRadius: ((DIAL - 8) / 2) * s,
                    backgroundColor: look.fill,
                    // A dial that warns by its own rule (a last card in hand) wears the level's edge on its disc, apart from the ring's own meter.
                    ...(warn && !threat.eliminated ? { borderWidth: 2 * s, borderColor: look.edge } : {}),
                    backgroundImage: critical ? undefined : `radial-gradient(circle, ${withAlphaHex(hue, 0.28)}, ${withAlphaHex(t.night, 0.92)})`,
                  }}
                >
                  {/* The disc is 38·s wide and counts on the word fitting (Day, Night): one line, shrunk to the disc at the phone's larger text sizes (docs/design-system.md, Type). */}
                  {zero ? (
                    // A lone zero wears a slash, since Marcellus SC's zero reads as a capital O (docs/design-system.md, Type).
                    <View>
                      {value}
                      <View testID={`${id}-slash`} pointerEvents="none" style={{ position: "absolute", left: "50%", top: "50%", width: 1.5 * s, height: 17 * s, marginLeft: -0.75 * s, marginTop: -8.5 * s, borderRadius: s, backgroundColor: valueColor, transform: [{ rotate: "28deg" }] }} />
                    </View>
                  ) : (
                    value
                  )}
                  {icon && icon !== "threat" ? <DialIcon name={icon} size={9 * s} tint={tint} critical={critical} t={t} s={s} /> : null}
                </View>
              </ArcRing>
              {/* A tick on the ring at each staging enemy's engagement cost: bone where the threat has reached it, faint where not yet. */}
              {elimination && !threat.eliminated
                ? ticks.map((cost, index) => {
                    const angle = threatMeter(cost, limit) * 2 * Math.PI - Math.PI / 2;
                    const r = (DIAL / 2 - 2) * s;
                    return (
                      <View
                        key={`${cost}:${index}`}
                        pointerEvents="none"
                        style={{ position: "absolute", left: (DIAL / 2) * s + r * Math.cos(angle) - 1.5 * s, top: (DIAL / 2) * s + r * Math.sin(angle) - 1.5 * s, width: 3 * s, height: 3 * s, borderRadius: 1.5 * s, backgroundColor: cost <= threat.threat ? t.bone : t.faint }}
                      />
                    );
                  })
                : null}
              {/* A notch on the ring at a level the threat is kept above (stage 2B's starting level): a short radial bar across the arc, apart from the engagement ticks' dots. */}
              {notch != null && !threat.eliminated ? (
                <View
                  testID={`${id}-notch`}
                  pointerEvents="none"
                  style={{ position: "absolute", left: (DIAL / 2) * s - 1 * s, top: -2.5 * s, width: 2 * s, height: 9 * s, borderRadius: 1 * s, backgroundColor: t.bone, transformOrigin: `${1 * s}px ${(DIAL / 2 + 2.5) * s}px`, transform: [{ rotate: `${threatMeter(notch, limit) * 360}deg` }] }}
                />
              ) : null}
            </View>
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: 999, borderWidth: 2 * s, borderColor: marked ? t.turn : t.accent }, ringStyle]} />
            {/* The current stage of several in play together: an accent ring just outside the dial, as the peeked seat's is bone. */}
            {current === true ? <View testID={`${id}-current`} pointerEvents="none" style={{ position: "absolute", top: -2 * s, left: -3 * s, right: -3 * s, bottom: -2 * s, borderRadius: 999, borderWidth: 1.5 * s, borderColor: t.accent }} /> : null}
            {/* The seat that acts: a gold ring just outside the dial, for as long as it is the one asked. */}
            {marked ? <ActingRing testID={`${id}-acting`} gold={t.turn} s={s} /> : null}
            {/* Peeking at this seat: a bone ring just outside the dial and an eye on its corner, clear of the label and its Ring mark. The seat asked keeps its gold ring there and adds the eye alone. */}
            {looked ? (
              <>
                <View testID={`${id}-viewing`} pointerEvents="none" style={{ position: "absolute", top: -2 * s, left: -3 * s, right: -3 * s, bottom: -2 * s, borderRadius: 999, borderWidth: marked ? 0 : 1.5 * s, borderColor: t.bone }} />
                <EyeMark testID={`${id}-eye`} s={s} />
              </>
            ) : null}
          </Animated.View>
          {captioned === true && !ring ? null : (
          <View className="items-start gap-0.5">
            <View className="flex-row items-center gap-1">
              {/* A seat's label (P1) and Life or Burden stand beside their dials; the lone threat dial is a number and is named "Threat" to a screen reader. */}
              {(label === "Threat" && icon === "threat") || captioned === true ? null : marked ? (
                <ActingPill testID={`${id}-pill`} gold={t.turn} s={s} beside={ring != null}>
                  <Text className="text-label" style={{ color: t.onTurn }}>{spacedSeatMark(label)}</Text>
                </ActingPill>
              ) : (
                <Text className={`text-label ${looked ? "text-bone" : "text-muted"}`}>{spacedSeatMark(label)}</Text>
              )}
              {ring ? (
                <View testID={`${id}-ring`}>
                  <GameIcon name={ringMark} size={12 * s} tint={ringMark === "oneRing" ? "accent" : "bone"} />
                </View>
              ) : null}
              {/* The held ally's words take the line under the label, so the token stands in the label's row, over the room those words need. */}
              {first && captioned !== true && allyWords ? <FirstPlayerToken testID={`${id}-first`} size={CAPTION_LINE * s} coin={t.bone} mark={t.night} /> : null}
            </View>
            {/* The first player token, under the label. Its place is as tall as the coin and has no width, so the dial is no wider for it. */}
            {first && captioned !== true && !allyWords ? (
              <Animated.View testID={`${id}-first`} pointerEvents="none" entering={badge.in} exiting={badge.out} style={{ width: 0, height: TOKEN_SIZE * s, overflow: "visible" }}>
                <View style={{ position: "absolute", left: 0, top: 0 }}>
                  <FirstPlayerToken size={TOKEN_SIZE * s} coin={t.bone} mark={t.night} />
                </View>
              </Animated.View>
            ) : null}
            {allyWords && brief !== true ? <Text numberOfLines={1} className="text-micro text-muted" style={{ maxWidth: 110 * s }}>{ring}</Text> : null}
          </View>
          )}
          {/* The caption: the name under the ring, over its foot, where the row has no room for it beside the ring. It hangs from the row's foot as the change badge does (inside the bar), takes no room in the row, never takes a tap, and gives way to the change badge, which stands in its place. A seat's caption is its letter ("P1"), on gold while the seat is the one asked; a caption in the danger tone then takes the ink of the gold and its "!" is a filled disc (WarnDot). */}
          {captioned === true && !delta ? (
            <View testID={`${id}-caption`} pointerEvents="none" style={{ position: "absolute", zIndex: 1, bottom: -badgeFoot(s), left: (DIAL_PAD - CAPTION_OVER) * s, width: (DIAL + 2 * CAPTION_OVER) * s, alignItems: "center" }}>
              <View style={{ maxWidth: "100%", flexDirection: "row", alignItems: "center", gap: CAPTION_TOKEN_GAP * s, borderRadius: 999, paddingLeft: (first ? CAPTION_TOKEN_PAD.left : CAPTION_PAD) * s, paddingRight: (first ? CAPTION_TOKEN_PAD.right : CAPTION_PAD) * s, backgroundColor: marked ? t.turn : withAlphaHex(t.night, 0.88) }}>
                {first ? <FirstPlayerToken testID={`${id}-first`} size={CAPTION_TOKEN * s} coin={marked ? t.onTurn : t.bone} mark={marked ? t.turn : t.night} /> : null}
                {warned ? <WarnDot testID={`${id}-warned`} size={CAPTION_TOKEN * s} ink={t.onTurn} gold={t.turn} /> : null}
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={shrinkFloor(textSize(s, 11), fontScale, 0.8)} className={`text-micro ${captionDanger === true ? "text-danger" : "text-bone"}`} style={{ flexShrink: 1, lineHeight: CAPTION_LINE * s, ...(marked ? { color: t.onTurn } : {}), ...(first ? { letterSpacing: 0 } : {}) }}>
                  {warned ? caption.replace(/^! /, "") : caption}
                </Text>
              </View>
            </View>
          ) : null}
          {/* The change badge floats over the disc's foot and takes no room, so the dial's row never changes height when it comes and goes; it ends inside the bar's foot (badgeFoot). */}
          {delta ? (
            <View pointerEvents="none" style={{ position: "absolute", zIndex: 1, bottom: -badgeFoot(s), left: 4 * s, width: DIAL * s, alignItems: "center" }}>
              <Animated.View
                key={change?.at}
                entering={badge.in}
                exiting={badge.out}
                style={{ borderRadius: 999, paddingHorizontal: 6 * s, backgroundColor: withAlphaHex(delta.lowered ? t.accent : t.threat, 0.22) }}
              >
                <Text testID={`${id}-delta`} numberOfLines={1} className="font-display text-label text-bone">
                  {delta.text}
                </Text>
              </Animated.View>
            </View>
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

/** The mark of the seat being peeked at, drawn from views so it is crisp at any size: an almond outline with its pupil, on a night dot. */
function EyeMark({ testID, s }: { testID: string; s: number }) {
  const t = useTableTokens();
  return (
    <View testID={testID} pointerEvents="none" style={{ position: "absolute", top: -2 * s, right: -3 * s, width: 16 * s, height: 16 * s, borderRadius: 8 * s, backgroundColor: t.night, borderWidth: 1, borderColor: t.bone, alignItems: "center", justifyContent: "center" }}>
      <View style={{ width: 11 * s, height: 6.5 * s, borderRadius: 6 * s, borderWidth: 1.25 * s, borderColor: t.bone, alignItems: "center", justifyContent: "center" }}>
        <View style={{ width: 3 * s, height: 3 * s, borderRadius: 2 * s, backgroundColor: t.bone }} />
      </View>
    </View>
  );
}
