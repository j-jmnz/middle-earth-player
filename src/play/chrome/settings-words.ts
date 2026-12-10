// The words and lists the Settings screen (src/screens/settings/view.tsx) and the table's settings panel (reading-panels.tsx) share,
// so the two say the same thing (user request, 2026-10-28). Pure, so a test reads them.
import { Platform } from "react-native";

import { FAN_MADE_PUBLISHERS } from "../../catalog/publishers.ts";
import type { CardQualityOption, FeatsOption, ConfirmTimeOption, ReduceMotionOption, RevealWaitOption, StrongOutlinesOption, TableListOption, ThemeOption, TitleFaceOption, UiScaleOption } from "../../ui/table-settings.ts";
import type { Speed } from "../../ui/motion-tokens.ts";

// The themes go by Middle-earth names: Ringwraith is the dark theme, Rivendell the light. A screen reader hears which is which (THEME_LABELS).
export const THEME_WORDS: Readonly<Record<ThemeOption, string>> = { dark: "Ringwraith", light: "Rivendell", system: "Auto" };
export const THEME_LABELS: Readonly<Record<ThemeOption, string>> = { dark: "Ringwraith, dark", light: "Rivendell, light", system: "Auto, matches your device" };
export const REDUCE_MOTION_WORDS: Readonly<Record<ReduceMotionOption, string>> = { system: "Auto", always: "On" };
export const SPEED_WORDS: Readonly<Record<Speed, string>> = { normal: "Normal", quick: "Quick", slow: "Slow" };
export const REVEAL_WAIT_WORDS: Readonly<Record<RevealWaitOption, string>> = { auto: "Move on", tap: "Wait for a tap" };
export const SCALE_WORDS: Readonly<Record<UiScaleOption, string>> = { small: "Small", medium: "Medium", large: "Large", xlarge: "Extra large" };
export const TABLE_LIST_WORDS: Readonly<Record<TableListOption, string>> = { system: "Auto", always: "On" };
export const CONFIRM_TIME_WORDS: Readonly<Record<ConfirmTimeOption, string>> = { standard: "Standard", long: "Long", none: "No limit", once: "One tap" };
export const STRONG_OUTLINES_WORDS: Readonly<Record<StrongOutlinesOption, string>> = { system: "Auto", always: "On", off: "Off" };
export const TITLE_FACE_WORDS: Readonly<Record<TitleFaceOption, string>> = { carved: "Carved", plain: "Plain" };
export const FEATS_WORDS: Readonly<Record<FeatsOption, string>> = { on: "On", quiet: "Quiet", off: "Off" };
export const QUALITY_WORDS: Readonly<Record<CardQualityOption, string>> = { high: "High", low: "Low" };

// Each row's detail states what the setting changes, in the player's words. The settings that make the game run smoother sit in the
// Performance category (settings-catalog.ts). The two volume rows have no detail: the name and the slider say it.
export const THEME_LINE = "Ringwraith is dark. Rivendell is light. Auto matches your device.";
export const SCALE_LINE = "Makes text, buttons and cards bigger or smaller, on every screen.";
// What the phone calls the setting Auto reads: iOS Increase Contrast, Android High contrast text.
export const CONTRAST_LINE = Platform.select({
  ios: "Thicker outlines on icons and counters, so they are easier to see. Auto follows Increase Contrast on your device.",
  default: "Thicker outlines on icons and counters, so they are easier to see. Auto follows High contrast text on your device.",
});
export const TITLE_FACE_LINE = "Carved is decorative. Plain is easier to read.";
export const PERFORMANCE_LINE = "Turn these down if the game stutters or your device gets hot. The game plays the same.";
export const QUALITY_LINE = "Low can make the table smoother on an older device. Enlarged cards stay sharp.";
export const FOG_LINE = "Drifting fog in the background. Turn it off to save battery.";
// What the Moving fog row says on Rivendell, whose fog is the table's only, and when Reduce motion already holds it still (the switch still
// saves its value).
export const FOG_LIGHT_LINE = "Drifting fog behind the table. Turn it off to save battery.";
export const FOG_REDUCED_LINE = "No effect now: Reduce motion stops the fog.";
export const SPEED_LINE = "How fast cards, attacks and effects move. Encounter reveals have their own speed. Quick also skips the phase titles.";
export const REVEAL_SPEED_LINE = "How fast each revealed encounter card comes to the centre, and how long it stays there.";
export const REVEAL_WAIT_LINE = "Move on shows the next card by itself. Wait for a tap holds each revealed card large until you tap Continue.";
export const REVEAL_REDUCED_LINE = "No effect now: Reduce motion shows no reveals.";
export const REDUCE_MOTION_LINE = "Turns off most animation, the moving fog and attack replays. Auto matches your device.";
export const SPOTLIGHT_LINE = "Shows a short replay of each attack that deals or blocks damage. Tap to skip it.";
export const HAPTICS_LINE = "A short buzz when something important happens.";
export const SOUNDS_LINE = "Short sounds when something important happens.";
export const MUSIC_LINE = "Background music for the menus and each scenario. It pauses while another app plays audio.";
export const STOP_OTHER_AUDIO_LINE = "On: your music or podcast stops when the game opens. Off: it keeps playing, and the game's sounds play over it.";
export const GUIDE_LINE = "Shows a short hint the first two times you reach each step of a round.";
export const STOPS_LINE = "The game pauses at the steps where you can play a card. Choose the steps on the side rail of the table.";
export const TIMING_TIPS_LINE = "When you enlarge a card, words such as Response, Shadow and Forced get a label. Tap a label to read its rule.";
export const DEBUG_LABEL = "Bug report tools";
export const DEBUG_LINE = "Adds Copy game state to the table menu, so you can paste a game into a bug report. The copy shows hidden cards and the deck order.";
export const AWAKE_LINE = "Stops the screen from turning off during a game. Uses more battery.";
// The assistive technology each platform names for the way in: VoiceOver and Switch Control and Voice Control, or TalkBack and Switch Access.
export const TABLE_LIST_LINE = Platform.select({
  ios: "Shows cards and choices as a text list. Auto turns it on with VoiceOver. Choose On for Switch Control or Voice Control.",
  default: "Shows cards and choices as a text list. Auto turns it on with TalkBack. Choose On for Switch Access.",
});
export const CONFIRM_TIME_LINE = "Buttons such as Pass and Done ask for a second tap. Choose how long they wait for it. One tap skips the second tap, but a choice that gives something up still asks twice.";
export const NONE_YET = "None yet";
// The Automatic Responses row's detail, empty and not.
export const ALWAYS_EMPTY_LINE = "When you choose Always use for a free Response, it appears here and plays without asking.";
export const ALWAYS_LINE = "These play without asking. Tap one to be asked again.";

export const OFFICIAL_CREDITS_TITLE = "Cards, data and type";
export const OFFICIAL_CREDITS =
  "Card data comes from RingsDB, Hall of Beorn and DragnCards. The type is Marcellus SC and Barlow Semi Condensed, under the SIL Open Font License.";

export const FEATS_CREDITS = "The pictures for feats and printed lists were made by a machine with Higgsfield (GPT Image 2.6).";

// The block about the app as a whole: the unofficial notice, then the privacy policy and Support this app.
export const THIS_APP_TITLE = "This app";
export const UNOFFICIAL_NOTICE = "This is a fan-made, unofficial app, not made, endorsed or sponsored by Fantasy Flight Games or Asmodee.";
export const PRIVACY_HINT = "Opens the privacy policy of this app in your browser";
export const SUPPORT_APP_LABEL = "Support this app";
export const SUPPORT_APP_HINT = "Opens how to support this app in your browser";

// The fan-made credit names the publisher from FAN_MADE_PUBLISHERS (src/catalog/publishers.ts), which also holds the two links the About page opens.
const ALEP = FAN_MADE_PUBLISHERS.alep;
export const FAN_MADE_CREDITS_TITLE = "Fan-made content";
export const FAN_MADE_SUPPORT_LABEL = `Support ${ALEP.shortName}`;
export const FAN_MADE_CREDITS = `Fan-made scenarios and cards come from ${ALEP.name} (${ALEP.shortName}). ${ALEP.shortName} gave permission for this app to use them. Money given to this app does not go to ${ALEP.shortName}. To support ${ALEP.shortName}, tap ${FAN_MADE_SUPPORT_LABEL}.`;
export const FAN_MADE_SITE_LABEL = `${ALEP.shortName} website`;
export const FAN_MADE_SITE_HINT = `Opens the ${ALEP.shortName} website in your browser`;
export const FAN_MADE_SUPPORT_HINT = `Opens the ${ALEP.shortName} support page in your browser`;

/** The Moving fog row's detail: why the fog is already off (Reduce motion holds it), else what the switch does, on Rivendell for the table's fog alone. */
export function fogLine(light: boolean, reduced: boolean): string {
  if (reduced) return FOG_REDUCED_LINE;
  return light ? FOG_LIGHT_LINE : FOG_LINE;
}

export type AlwaysRow = { effectId: string; label: string };

/**
 * The Responses set to Always, one row each by its card's name (the id when the card is unknown), in the order they were chosen.
 * `name` finds a card's name by code; `prefix` begins each label ("Ask again: " on the table's panel).
 */
export function alwaysRows(alwaysUse: readonly string[], effects: readonly { id: string; cardCode: string }[], name: (code: string) => string | undefined, prefix = ""): AlwaysRow[] {
  return alwaysUse.map((effectId) => {
    const code = effects.find((effect) => effect.id === effectId)?.cardCode;
    return { effectId, label: `${prefix}${(code ? name(code) : undefined) ?? effectId}` };
  });
}

/** The card codes whose names the Responses list needs. */
export function alwaysCodes(alwaysUse: readonly string[], effects: readonly { id: string; cardCode: string }[]): string[] {
  const codes = new Set<string>();
  for (const effectId of alwaysUse) {
    const code = effects.find((effect) => effect.id === effectId)?.cardCode;
    if (code) codes.add(code);
  }
  return [...codes];
}

// The feats settings (docs/design-system-feats.md, The settings for feats).
export const FEATS_LINE = "On: the end of a game shows the feats it earned. Quiet: nothing is shown, and the Feats screen stays. Off: the Feats capsule is hidden too.";
export const FEATS_PROGRESS_LINE = "One line for a counted feat that the game moved.";
export const FEATS_PROGRESS_OFF_LINE = "Shown only when Feats is On.";
export const FEATS_NOTE = "Feats are recorded in every mode, so nothing is lost when you turn them on again. They never send a notification, never expire, never read the clock and never unlock or change anything in play.";
