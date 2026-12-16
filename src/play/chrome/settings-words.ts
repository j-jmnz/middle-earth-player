// The words and lists the Settings screen (src/screens/settings/view.tsx) and the table's settings panel (reading-panels.tsx) share,
// so the two say the same thing (user request, 2026-10-28). Pure, so a test reads them.
import { Platform } from "react-native";

import { FAN_MADE_PUBLISHERS } from "../../catalog/publishers.ts";
import type { CardQualityOption, FeatsOption, FullCardOption, PortraitSizeOption, TableLookOption, ConfirmTimeOption, MarkColorOption, ReduceMotionOption, RevealWaitOption, StrongOutlinesOption, TableListOption, ThemeOption, TitleFaceOption, UiScaleOption } from "../../ui/table-settings.ts";
import type { Speed } from "../../ui/motion-tokens.ts";
import type { ThemeName } from "../../ui/theme.ts";

// The themes go by Middle-earth names: Ringwraith is the dark theme, Rivendell the light, Mordor the dark one in red. A screen reader hears which is which (THEME_LABELS).
export const THEME_WORDS: Readonly<Record<ThemeOption, string>> = { dark: "Ringwraith", light: "Rivendell", mordor: "Mordor", system: "Auto" };
export const THEME_LABELS: Readonly<Record<ThemeOption, string>> = { dark: "Ringwraith, dark", light: "Rivendell, light", mordor: "Mordor, dark and red", system: "Auto, matches your device" };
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
export const TABLE_LOOK_WORDS: Readonly<Record<TableLookOption, string>> = { cards: "Full cards", avatars: "Portraits" };
export const PORTRAIT_SIZE_WORDS: Readonly<Record<PortraitSizeOption, string>> = { small: "Small", medium: "Medium", large: "Large" };
// The colours of the other player's marks at an online table (screens/online/signals/mark-colors.ts).
export const MARK_COLOR_WORDS: Readonly<Record<MarkColorOption, string>> = { blue: "Blue", green: "Green", gold: "Gold", red: "Red", purple: "Purple" };
export const FULL_CARD_WORDS: Readonly<Record<FullCardOption, string>> = { press: "On click", hover: "On hover" };

// Each row's detail states what the setting changes, in the player's words. The settings that make the game run smoother sit in the
// Performance category (settings-catalog.ts). The two volume rows have no detail: the name and the slider say it.
export const THEME_LINE = "Ringwraith is dark, Rivendell is light, Mordor is dark and red. Auto follows your device.";
export const SCALE_LINE = "The size of text, buttons and cards everywhere in the app.";
// What the phone calls the setting Auto reads: iOS Increase Contrast, Android High contrast text.
export const CONTRAST_LINE = Platform.select({
  ios: "Thicker outlines on icons and counters. Auto follows Increase Contrast on your device.",
  default: "Thicker outlines on icons and counters. Auto follows High contrast text on your device.",
});
export const TITLE_FACE_LINE = "Carved is decorative. Plain is easier to read.";
export const PERFORMANCE_LINE = "Turn these down if the game stutters or your device runs hot.";
export const TABLE_LOOK_LINE = "Portraits shows each card in play as its picture in a frame, with its stats under it. Your hand and the quest card stay full cards.";
export const PORTRAIT_SIZE_LINE = "How large the portraits are on the table. A crowded table still makes them smaller so that every card fits.";
export const FULL_CARD_LINE = "On hover shows the full card when the pointer rests on a card for a moment. A click always shows it.";
// Added to Show the full card's line while Keyboard shortcuts are on: they are what turn the Alt look on.
export const FULL_CARD_ALT_LINE = " Holding Alt shows it at once.";
export const QUALITY_LINE = "Low runs smoother on older devices. Enlarged cards stay sharp.";
// What the Moving background row says in each theme: fog on Ringwraith, the table's mist on Rivendell, embers on Mordor; and when Reduce motion already
// holds it still (the switch still saves its value). The setting's key stays `fogDrift`, so no save changes.
export const FOG_LINE = "Drifting fog in the background. Turn it off to save battery.";
export const FOG_LIGHT_LINE = "Drifting mist behind the table. Turn it off to save battery.";
export const FOG_MORDOR_LINE = "Embers rising in the background. Turn it off to save battery.";
export const FOG_REDUCED_LINE = "Reduce motion already stops the moving background.";
export const SPEED_LINE = "How fast cards, attacks and effects move. Quick also skips the phase titles.";
export const REVEAL_SPEED_LINE = "How fast a revealed encounter card moves to the centre, and how long it stays.";
export const REVEAL_WAIT_LINE = "Wait for a tap is Hold each card: each encounter card waits until you tap Continue. Move on shows the next card by itself.";
// The name of Wait for a tap where the table offers it: the button beside a revealed card and the Pauses panel's row (docs/design-system-table.md, Motion, Reveal).
export const HOLD_EACH_WORDS = "Hold each card";
export const REVEAL_SPEED_STILL_LINE = "With Reduce motion on, the card does not move. This sets how long it stays.";
export const REDUCE_MOTION_LINE = "Cuts most animation, the moving background and attack replays. Auto follows your device.";
export const SPOTLIGHT_LINE = "A short replay of each attack that deals or blocks damage. Tap to skip it.";
export const HAPTICS_LINE = "A short buzz when something important happens.";
export const SOUNDS_LINE = "Short sounds when something important happens.";
export const MUSIC_LINE = "Music for the menus and each scenario. It pauses while another app plays audio.";
export const MENU_SHUFFLE_LINE = "Each time the app opens, the menus play a calm piece of the score chosen at random. Games keep their own music.";
export const MUSIC_OFF_LINE = "Not used while Music is off.";
export const STOP_OTHER_AUDIO_LINE = "When on, your music or podcast stops as the game opens. When off, it keeps playing under the game's sounds.";
export const GUIDE_LINE = "A short hint the first two times you reach each step of a round.";
export const STOPS_LINE = "The game pauses where you can play a card. Pick the steps on the table's side rail.";
export const SPHERE_TALLY_LINE = "Shows each sphere's symbol and its total resources above your deck.";
export const TIMING_TIPS_LINE = "Adds a label to words such as Response, Shadow and Forced on an enlarged card. Tap a label to read its rule.";
// The online table's rows (Settings, Online play, and the table's settings panel at an online table).
export const CHAT_LINE = "Off hides the Chat pill and every message on this device. You can still report a player from their name.";
export const CHAT_PREVIEW_LINE = "Shows the first line of a new message over the table for a few seconds. Off keeps only the count on the Chat pill.";
export const MARKS_LINE = "Shows what the other player looks at, picks, moves and points at, with their name. Off hides these marks.";
export const MARK_COLOR_LINE = "The colour of the other player's marks on your table.";
export const PEEK_RETURN_LINE = "When you look at the other player's area, the view stays there until you go back. On, it goes back to your area when your decision comes.";
export const DECISION_SOUND_LINE = "Plays one short sound when the other player's move brings the decision to you.";
export const DECISION_HAPTIC_LINE = "Gives one short tick when the other player's move brings the decision to you.";
export const DECISION_NOTIFY_LINE = "Shows a notification when the other player's move brings the decision to you while this window is hidden. The browser asks to allow it when you turn this on.";
export const DECISION_NOTIFY_DENIED_LINE = "The browser did not allow notifications. Allow them for this site in the browser's settings, then turn this on again.";
export const CASUAL_DECKS_LINE = "Lets you play a deck of 30 or more cards. The rules ask for 50.";
export const DEBUG_LABEL = "Bug report tools";
export const DEBUG_LINE = "Adds Copy game state to the table menu, for pasting a game into a bug report. The copy shows hidden cards and the deck order.";
export const AWAKE_LINE = "Keeps the screen on during a game. Uses more battery.";
// The assistive technology each platform names for the way in: VoiceOver and Switch Control and Voice Control, or TalkBack and Switch Access.
export const TABLE_LIST_LINE = Platform.select({
  ios: "Shows cards and choices as a text list. Auto turns it on with VoiceOver. Pick On for Switch Control or Voice Control.",
  default: "Shows cards and choices as a text list. Auto turns it on with TalkBack. Pick On for Switch Access.",
});
export const CONFIRM_TIME_LINE = "Pass, Done and similar buttons ask for a second tap. Pick how long they wait. One tap needs no second tap, except on a choice that gives something up.";
export const NONE_YET = "None yet";
// The Automatic Responses row's detail, empty and not.
export const ALWAYS_EMPTY_LINE = "Free Responses you set to Always use show up here and play without asking.";
export const ALWAYS_LINE = "These play without asking. Tap one to be asked again.";

export const OFFICIAL_CREDITS_TITLE = "Cards, data and type";
export const OFFICIAL_CREDITS =
  "Card data comes from RingsDB, Hall of Beorn and DragnCards. The type is Marcellus SC and Barlow Semi Condensed, under the SIL Open Font License.";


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
export const FAN_MADE_CREDITS = `Fan-made scenarios and cards come from ${ALEP.name} (${ALEP.shortName}), used with their permission. Money given to this app does not reach ${ALEP.shortName}: to support them, tap ${FAN_MADE_SUPPORT_LABEL}.`;
export const FAN_MADE_SITE_LABEL = `${ALEP.shortName} website`;
export const FAN_MADE_SITE_HINT = `Opens the ${ALEP.shortName} website in your browser`;
export const FAN_MADE_SUPPORT_HINT = `Opens the ${ALEP.shortName} support page in your browser`;

/** The Moving background row's detail: why it is already off (Reduce motion holds it), else what the switch moves in the theme: the fog, the table's mist on Rivendell, the embers on Mordor. */
export function fogLine(theme: ThemeName, reduced: boolean): string {
  if (reduced) return FOG_REDUCED_LINE;
  if (theme === "mordor") return FOG_MORDOR_LINE;
  return theme === "light" ? FOG_LIGHT_LINE : FOG_LINE;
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
