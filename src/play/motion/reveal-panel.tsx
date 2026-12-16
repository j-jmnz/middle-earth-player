// The views beside a revealed card shown large (docs/design-system-table.md, Motion, Reveal; their place: motion/reveal-aside.ts). A card that waits for a
// tap (After each reveal set to Wait for a tap) has a panel: its printed When Revealed, what it did, the Continue, which alone moves the run on to the next
// card (reveal-steps.ts), and under it the quiet Stop holding line, which sets After each reveal to Move on and lets the run move on by itself. A run that
// moves on by itself has a quiet Hold each card button there instead, which sets Wait for a tap and holds the run. Views over the canvas, not drawings on
// it, so they are real buttons for a keyboard and a screen reader.
import type { ReactNode } from "react";
import { Pressable, ScrollView, View } from "react-native";

import { SecondaryButton } from "../../ui/buttons.tsx";
import { useFocusRing } from "../../ui/focus-ring.ts";
import { CONTROL_RADIUS } from "../../ui/radius.ts";
import { panelSurface } from "../../ui/surfaces.ts";
import { Text } from "../../ui/text.tsx";
import { touchSlop, useUiScale } from "../../ui/ui-scale.ts";
import { useTableTokens } from "../../ui/use-table-tokens.ts";
import { HOLD_EACH_WORDS } from "../chrome/settings-words.ts";
import { stopHoldingClear, type Aside } from "./reveal-aside.ts";
import type { RevealWait } from "./reveal-run.ts";

/** The width the panel takes where the room allows, and the narrowest it reads well at, in Medium's points. */
export const PANEL_W = 300;
export const PANEL_LEAST = 180;

/** About the Hold each card button's width, in Medium's points. */
export const HOLD_W = 150;

/** What a card that waits says beside it: its name, its printed When Revealed (null for none) and what it did (its line, store/reveal-words.ts). */
export type WaitingWords = { name: string; text: string | null; result: string };

/**
 * The words the Continue says to a screen reader: the card, its When Revealed and what it did (which the canvas and the panel show), which card of the run
 * it is, and what the tap does.
 */
export function continueLabel(wait: RevealWait, line: string): string {
  const said = line === "" ? "" : `${line}. `;
  const last = wait.index + 1 >= wait.count;
  return `${said}Revealed card ${wait.index + 1} of ${wait.count}. ${last ? "Continue." : "Continue to the next card."}`;
}

// The room between the panel's parts, in Medium's points.
const GAP = 8;

// The band beside the card, the views centred in it.
function Band({ aside, children }: { aside: Aside; children: ReactNode }) {
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: aside.x, width: aside.width, top: aside.top, height: Math.max(0, aside.bottom - aside.top), justifyContent: "center" }}>
      {children}
    </View>
  );
}

/**
 * The panel of a card that waits for a tap. The Continue is a secondary, not a primary: the dock's primary still answers the rules, and the two must not look
 * like one action. The web's Space presses it while it shows (reveal-wait-store.ts). The text scrolls when the band is too short for it.
 */
export function RevealPanel({ wait, words, aside, onContinue, onStopHolding }: { wait: RevealWait; words: WaitingWords; aside: Aside; onContinue: () => void; onStopHolding: () => void }) {
  const t = useTableTokens();
  const s = useUiScale();
  const line = [words.name, words.text, words.result].filter((part) => part != null && part !== "").join(". ");
  return (
    <Band aside={aside}>
      <View testID="reveal-panel" className="rounded-container" style={{ ...panelSurface(false, t), maxHeight: "100%", padding: 12 * s, gap: GAP * s }}>
        <ScrollView style={{ flexShrink: 1, flexGrow: 0 }} accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden>
          {words.text ? (
            <Text testID="reveal-panel-text" className="text-body" style={{ color: t.bone }}>
              {words.text}
            </Text>
          ) : null}
          <Text testID="reveal-panel-result" className="text-body font-semibold" style={{ color: t.bone, marginTop: words.text ? 8 * s : 0 }}>
            {words.result}
          </Text>
        </ScrollView>
        <SecondaryButton label="Continue" tone="bone" onPress={onContinue} accessibilityLabel={continueLabel(wait, line)} testID="reveal-continue" />
        <StopHolding onPress={onStopHolding} gap={GAP * s} />
      </View>
    </Band>
  );
}

// The quiet line under the Continue, styled as the dock's pause reason line (choice/dock/pause-reason-line.tsx): two muted words and what a tap does in
// underlined bone, one control. Its hit slop reaches 44 pt; where that is more than the `gap` above it (Small), the line stands lower by the difference, so
// its target never overlaps the Continue's.
function StopHolding({ onPress, gap }: { onPress: () => void; gap: number }) {
  const t = useTableTokens();
  const s = useUiScale();
  const ring = useFocusRing();
  const slop = touchSlop(s, 32 * s);
  const clear = stopHoldingClear(slop, gap);
  return (
    <Pressable
      {...ring.props}
      testID="reveal-stop-holding"
      accessibilityRole="button"
      accessibilityLabel="Stop holding. The rest of the encounter cards move on by themselves"
      hitSlop={{ top: slop, bottom: slop }}
      onPress={onPress}
      style={{ minHeight: 32 * s, marginTop: clear, justifyContent: "center", borderRadius: CONTROL_RADIUS, ...ring.style }}
    >
      <View className="flex-row flex-wrap items-center justify-center" style={{ columnGap: 6 * s }}>
        <Text className="text-label" style={{ color: t.muted }}>
          Each card waits
        </Text>
        <Text className="text-label" style={{ color: t.bone, textDecorationLine: "underline" }}>
          Stop holding
        </Text>
      </View>
    </Pressable>
  );
}

/** Hold each card, beside a card of a run that moves on by itself: a quiet secondary, not the dock's answer. */
export function RevealHoldEach({ aside, onPress }: { aside: Aside; onPress: () => void }) {
  return (
    <Band aside={aside}>
      <View className="flex-row">
        <SecondaryButton label={HOLD_EACH_WORDS} tone="bone" onPress={onPress} accessibilityHint="Each revealed encounter card then waits for Continue" testID="reveal-hold-each" />
      </View>
    </Band>
  );
}
