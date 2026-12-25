// The words and lists the Settings screen (src/screens/settings/view.tsx) and the table's settings panel (reading-panels.tsx) share,
// so the two say the same thing (user request, 2026-10-28). The words are in the table (src/ui/words/messages/en/settings.po, in the language of the Language setting); each function here takes the table
// `w` it speaks from, which a render reads with `useWords()` and passes in, so the result follows the language. Pure, so a test reads them.
import { Platform } from "react-native";

import { FAN_MADE_PUBLISHERS } from "../../catalog/publishers.ts";
import type { CardQualityOption, FeatsOption, FullCardOption, PortraitSizeOption, TableBackgroundOption, TableLookOption, ConfirmTimeOption, MarkColorOption, ReduceMotionOption, RevealWaitOption, StrongOutlinesOption, TableListOption, ThemeOption, TitleFaceOption, UiScaleOption } from "../../ui/table-settings.ts";
import type { Speed } from "../../ui/motion-tokens.ts";
import type { ThemeName } from "../../ui/theme.ts";
import type { Words } from "../../ui/words/index.ts";

// The themes go by Middle-earth names: Ringwraith is the dark theme, Rivendell the light, Mordor the dark one in red. A screen reader hears which is which (themeLabels).
export const themeWords = (w: Words): Readonly<Record<ThemeOption, string>> => ({ dark: w.themeRingwraith, light: w.themeRivendell, mordor: w.themeMordor, system: w.optionAuto });
export const themeLabels = (w: Words): Readonly<Record<ThemeOption, string>> => ({ dark: w.themeLabelRingwraith, light: w.themeLabelRivendell, mordor: w.themeLabelMordor, system: w.themeLabelAuto });
export const reduceMotionWords = (w: Words): Readonly<Record<ReduceMotionOption, string>> => ({ system: w.optionAuto, always: w.optionOn });
export const speedWords = (w: Words): Readonly<Record<Speed, string>> => ({ normal: w.speedNormal, quick: w.speedQuick, slow: w.speedSlow });
export const revealWaitWords = (w: Words): Readonly<Record<RevealWaitOption, string>> => ({ auto: w.revealMoveOn, tap: w.revealWaitForTap });
export const scaleWords = (w: Words): Readonly<Record<UiScaleOption, string>> => ({ small: w.scaleSmall, medium: w.scaleMedium, large: w.scaleLarge, xlarge: w.scaleXLarge });
export const tableListWords = (w: Words): Readonly<Record<TableListOption, string>> => ({ system: w.optionAuto, always: w.optionOn });
export const confirmTimeWords = (w: Words): Readonly<Record<ConfirmTimeOption, string>> => ({ standard: w.confirmStandard, long: w.confirmLong, none: w.confirmNone, once: w.confirmOnce });
export const strongOutlinesWords = (w: Words): Readonly<Record<StrongOutlinesOption, string>> => ({ system: w.optionAuto, always: w.optionOn, off: w.optionOff });
export const titleFaceWords = (w: Words): Readonly<Record<TitleFaceOption, string>> => ({ carved: w.titleFaceCarved, plain: w.titleFacePlain });
export const featsWords = (w: Words): Readonly<Record<FeatsOption, string>> => ({ on: w.optionOn, quiet: w.featsQuiet, off: w.optionOff });
export const qualityWords = (w: Words): Readonly<Record<CardQualityOption, string>> => ({ high: w.qualityHigh, low: w.qualityLow });
export const tableLookWords = (w: Words): Readonly<Record<TableLookOption, string>> => ({ cards: w.tableLookCards, avatars: w.tableLookAvatars });
// What lies under the table: the theme's own background, or an official playmat by name (src/ui/playmats/playmats.ts).
export const tableBackgroundWords = (w: Words): Readonly<Record<TableBackgroundOption, string>> => ({
  theme: w.tableBackgroundTheme,
  fellowship: w.playmatFellowship,
  hobbit: w.playmatHobbit,
  "flame-of-the-west": w.playmatFlameOfTheWest,
  "black-riders": w.playmatBlackRiders,
  "on-the-doorstep": w.playmatOnTheDoorstep,
});
export const portraitSizeWords = (w: Words): Readonly<Record<PortraitSizeOption, string>> => ({ small: w.scaleSmall, medium: w.scaleMedium, large: w.scaleLarge });
// The colours of the other player's marks at an online table (screens/online/signals/mark-colors.ts).
export const markColorWords = (w: Words): Readonly<Record<MarkColorOption, string>> => ({ blue: w.markBlue, green: w.markGreen, gold: w.markGold, red: w.markRed, purple: w.markPurple });
export const fullCardWords = (w: Words): Readonly<Record<FullCardOption, string>> => ({ press: w.fullCardPress, hover: w.fullCardHover });
// A two-word choice for a setting that is a flag (Progress at the end of a game).
export const onOffWords = (w: Words): Readonly<Record<"on" | "off", string>> => ({ on: w.optionOn, off: w.optionOff });

// What the phone calls the setting Auto reads: iOS Increase Contrast, Android High contrast text.
export const contrastLine = (w: Words): string => Platform.select({ ios: w.setLineContrastIos, default: w.setLineContrastOther });
// The assistive technology each platform names for the way in: VoiceOver and Switch Control and Voice Control, or TalkBack and Switch Access.
export const tableListLine = (w: Words): string => Platform.select({ ios: w.setLineTableListIos, default: w.setLineTableListOther });

/**
 * The Moving background row's detail: why it is already off (Reduce motion holds it), else what the switch moves in the theme: the fog, the table's mist on Rivendell, the embers on Mordor.
 * `battery` keeps its clause about saving battery, which a computer drops (settings-platform.ts, PLATFORM_CLAUSES). `mat`: a playmat lies on the table, which on Rivendell is the one place that moves. The setting's key stays `fogDrift`, so no save changes.
 */
export function fogLine(w: Words, theme: ThemeName, reduced: boolean, battery = true, mat = false): string {
  if (reduced) return w.setLineFogReduced;
  if (mat && theme === "light") return w.setLineFogMat;
  if (theme === "mordor") return w.setLineFogMordor({ battery });
  return theme === "light" ? w.setLineFogLight({ battery }) : w.setLineFogDark({ battery });
}

// The fan-made credit names the publisher from FAN_MADE_PUBLISHERS (src/catalog/publishers.ts), which also holds the two links the About page opens.
const ALEP = FAN_MADE_PUBLISHERS.alep;
export const fanMadeCredits = (w: Words): string => w.fanMadeCredits({ name: ALEP.name, short: ALEP.shortName });
export const fanMadeSupportLabel = (w: Words): string => w.fanMadeSupportLabel({ short: ALEP.shortName });
export const fanMadeSiteLabel = (w: Words): string => w.fanMadeSiteLabel({ short: ALEP.shortName });
// What a screen reader hears for the fan-made links.
export const fanMadeSiteHint = (w: Words): string => w.setPublisherSiteHint({ name: ALEP.shortName });
export const fanMadeSupportHint = (w: Words): string => w.setPublisherSupportHint({ name: ALEP.shortName });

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
