// The settings rows the Settings pages (src/screens/settings/view.tsx) and the table's settings panel (reading-panels.tsx) share (docs/design-system.md,
// Components and Settings): each setting's row, drawn by id, so a category page, a search result and the panel say the same thing. Which rows
// each draws is settings-catalog.ts; what a platform draws is settings-platform.ts. They live in src/play because src/play cannot import
// src/screens. `testPrefix` is `app-settings` on the Settings pages and `settings` on the panel.
import { View } from "react-native";
import type { ReactNode } from "react";

import { TextButton } from "../../ui/buttons.tsx";
import { Segmented } from "../../ui/segmented.tsx";
import { SettingSwitch } from "../../ui/setting-switch.tsx";
import { FULL_CARD_ALT_LINE, FULL_CARD_LINE, FULL_CARD_WORDS, TABLE_LOOK_LINE, TABLE_LOOK_WORDS, PORTRAIT_SIZE_LINE, PORTRAIT_SIZE_WORDS, REVEAL_SPEED_LINE, REVEAL_SPEED_STILL_LINE, REVEAL_WAIT_LINE, REVEAL_WAIT_WORDS, ALWAYS_EMPTY_LINE, ALWAYS_LINE, AWAKE_LINE, CASUAL_DECKS_LINE, CONFIRM_TIME_LINE, CONFIRM_TIME_WORDS, CONTRAST_LINE, DEBUG_LINE, FEATS_LINE, FEATS_PROGRESS_LINE, FEATS_PROGRESS_OFF_LINE, FEATS_WORDS, fogLine, GUIDE_LINE, HAPTICS_LINE, MUSIC_LINE, MENU_SHUFFLE_LINE, MUSIC_OFF_LINE, STOP_OTHER_AUDIO_LINE, SOUNDS_LINE, NONE_YET, QUALITY_LINE, QUALITY_WORDS, REDUCE_MOTION_LINE, REDUCE_MOTION_WORDS, SCALE_LINE, SCALE_WORDS, SPEED_LINE, SPEED_WORDS, SPOTLIGHT_LINE, STOPS_LINE, STRONG_OUTLINES_WORDS, TITLE_FACE_LINE, TITLE_FACE_WORDS, TABLE_LIST_WORDS, THEME_LABELS, THEME_LINE, THEME_WORDS, TIMING_TIPS_LINE, SPHERE_TALLY_LINE, CHAT_LINE, CHAT_PREVIEW_LINE, MARKS_LINE, MARK_COLOR_LINE, MARK_COLOR_WORDS, PEEK_RETURN_LINE, DECISION_SOUND_LINE, DECISION_HAPTIC_LINE, type AlwaysRow } from "./settings-words.ts";
import { drawnFor, SETTING_TITLES, type SettingId } from "./settings-catalog.ts";
import { platformLine, TABLE_LIST_DETAIL, useShortcutsOn } from "./settings-platform.ts";
import { CHECK_LINE } from "../../ui/update/offer.ts";
import { DecisionNotifyRow } from "./notify-row.tsx";
import { playSound } from "../../ui/sound/sound.ts";
import { VolumeSlider } from "../../ui/sound/volume-slider.tsx";
import { SPEEDS } from "../../ui/motion-tokens.ts";
import { useReduceMotion } from "../../ui/motion-run.ts";
import { CARD_QUALITY_OPTIONS, FULL_CARD_OPTIONS, PORTRAIT_SIZE_OPTIONS, TABLE_LOOK_OPTIONS, CONFIRM_TIME_OPTIONS, FEATS_OPTIONS, MARK_COLOR_OPTIONS, REDUCE_MOTION_OPTIONS, REVEAL_WAIT_OPTIONS, STRONG_OUTLINES_OPTIONS, TABLE_LIST_OPTIONS, THEME_OPTIONS, TITLE_FACE_OPTIONS, UI_SCALE_OPTIONS, type TableSettings } from "../../ui/table-settings.ts";
import { useTheme } from "../../ui/theme.ts";
import { useUiScale } from "../../ui/ui-scale.ts";
import { Text } from "../../ui/text.tsx";

/** A choice row: its name and what it does over the control, which keeps the full width so three words fit at Large. */
export function SettingChoice({ title, detail, children, testID, dim = false }: { title: string; detail?: string | undefined; children: ReactNode; testID: string; dim?: boolean }) {
  const s = useUiScale();
  // `dim`: the setting has no effect now (as a switch's, setting-switch.tsx); it still saves.
  return (
    <View testID={testID} className="min-h-touch" style={{ paddingVertical: 10 * s, gap: 8 * s, opacity: dim ? 0.75 : 1 }}>
      <View>
        <Text className="text-body font-semibold text-bone">{title}</Text>
        {detail ? (
          <Text className="text-label text-muted" style={{ marginTop: 2 * s }}>
            {detail}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

/** A choice row over a stretched Segmented: `id` is the row's test id and the options' prefix, `title` its name to a screen reader too. */
export function ChoiceRow<T extends string>({ title, detail, id, options, words, labels, value, onChange, dim = false }: { title: string; detail?: string | undefined; id: string; options: readonly T[]; words: Partial<Record<T, string>>; labels?: Partial<Record<T, string>>; value: T; onChange: (next: T) => void; dim?: boolean }) {
  return (
    <SettingChoice title={title} detail={detail} testID={id} dim={dim}>
      <Segmented options={options} value={value} onChange={onChange} testIDPrefix={id} accessibilityLabel={title} stretch words={words} labels={labels} />
    </SettingChoice>
  );
}

// A two-word choice for a setting that is a flag (Progress at the end of a game).
const ON_OFF = ["on", "off"] as const;
const ON_OFF_WORDS = { on: "On", off: "Off" } as const;

// A new effects volume is written, then a sound plays at it, so the player hears what they chose.
function setVolume(onChange: (change: Partial<TableSettings>) => void, soundVolume: number): void {
  onChange({ soundVolume });
  playSound("ui.confirm");
}

type RowProps = {
  settings: TableSettings;
  onChange: (change: Partial<TableSettings>) => void;
  // The free Responses set to Always, by name: tap to have the table ask again.
  always: readonly AlwaysRow[];
  testPrefix: string;
};


/**
 * The rows `rows` names, in that order, each showing what it does. Every change goes through `onChange`; the stored `uiScale` and
 * `theme` apply at once. The caller passes only rows the platform draws (settings-catalog.ts, rowsFor). `bare` names the rows drawn with no line
 * under the name (the table's panel: settings-catalog.ts, PANEL_BARE_ROWS).
 */
export function SettingRows({ rows, bare, ...props }: RowProps & { rows: readonly SettingId[]; bare?: readonly SettingId[] }) {
  return (
    <>
      {rows.map((id) => (
        <SettingRow key={id} id={id} bare={bare?.includes(id) === true} {...props} />
      ))}
    </>
  );
}

/** One setting's row by id. */
export function SettingRow({ id, settings, onChange, always, testPrefix, bare }: RowProps & { id: SettingId; bare?: boolean }) {
  const tid = (name: string) => `${testPrefix}-${name}`;
  // A bare row draws its name and its control alone; a switch is still heard with its line (`hint`).
  const line = (text: string): string | undefined => (bare ? undefined : text);
  // The fog is already off under reduced motion: the row says so, dimmed, and still saves. On Rivendell it moves only the table's fog, and says so.
  const theme = useTheme();
  const reduced = useReduceMotion();
  const shortcuts = useShortcutsOn();
  const title = SETTING_TITLES[id];
  switch (id) {
    case "theme":
      return <ChoiceRow title={title} detail={line(THEME_LINE)} id={tid("theme")} options={THEME_OPTIONS} words={THEME_WORDS} labels={THEME_LABELS} value={settings.theme} onChange={(theme) => onChange({ theme })} />;
    case "scale":
      return <ChoiceRow title={title} detail={line(SCALE_LINE)} id={tid("scale")} options={UI_SCALE_OPTIONS} words={SCALE_WORDS} value={settings.uiScale} onChange={(uiScale) => onChange({ uiScale })} />;
    case "contrast":
      return <ChoiceRow title={title} detail={line(CONTRAST_LINE)} id={tid("contrast")} options={STRONG_OUTLINES_OPTIONS} words={STRONG_OUTLINES_WORDS} value={settings.highContrast} onChange={(highContrast) => onChange({ highContrast })} />;
    case "sphereTally":
      return <SettingSwitch roomy label={title} detail={line(SPHERE_TALLY_LINE)} hint={SPHERE_TALLY_LINE} value={settings.sphereTally} onChange={(sphereTally) => onChange({ sphereTally })} testID={tid("sphere-tally")} />;
    case "titleFace":
      return <ChoiceRow title={title} detail={line(TITLE_FACE_LINE)} id={tid("title-face")} options={TITLE_FACE_OPTIONS} words={TITLE_FACE_WORDS} value={settings.titleFace} onChange={(titleFace) => onChange({ titleFace })} />;
    case "quality":
      return <ChoiceRow title={title} detail={line(QUALITY_LINE)} id={tid("quality")} options={CARD_QUALITY_OPTIONS} words={QUALITY_WORDS} value={settings.cardQuality} onChange={(cardQuality) => onChange({ cardQuality })} />;
    case "tableLook":
      return <ChoiceRow title={title} detail={line(TABLE_LOOK_LINE)} id={tid("table-look")} options={TABLE_LOOK_OPTIONS} words={TABLE_LOOK_WORDS} value={settings.tableLook} onChange={(tableLook) => onChange({ tableLook })} />;
    case "portraitSize":
      if (!drawnFor(id, settings)) return null;
      return <ChoiceRow title={title} detail={line(PORTRAIT_SIZE_LINE)} id={tid("portrait-size")} options={PORTRAIT_SIZE_OPTIONS} words={PORTRAIT_SIZE_WORDS} value={settings.portraitSize} onChange={(portraitSize) => onChange({ portraitSize })} />;
    case "fullCard":
      return <ChoiceRow title={title} detail={line(shortcuts ? FULL_CARD_LINE + FULL_CARD_ALT_LINE : FULL_CARD_LINE)} id={tid("full-card")} options={FULL_CARD_OPTIONS} words={FULL_CARD_WORDS} value={settings.fullCardWith} onChange={(fullCardWith) => onChange({ fullCardWith })} />;
    case "fog":
      return <SettingSwitch roomy label={title} detail={line(platformLine(fogLine(theme, reduced)))} hint={platformLine(fogLine(theme, reduced))} dim={reduced} value={settings.fogDrift} onChange={(fogDrift) => onChange({ fogDrift })} testID={tid("fog")} />;
    case "speed":
      return <ChoiceRow title={title} detail={line(SPEED_LINE)} id={tid("speed")} options={SPEEDS} words={SPEED_WORDS} value={settings.animationSpeed} onChange={(animationSpeed) => onChange({ animationSpeed })} />;
    case "revealSpeed":
      // Under reduced motion each revealed card is shown still: the speed then sets only how long it stays, and the row says so.
      return <ChoiceRow title={title} detail={line(reduced ? REVEAL_SPEED_STILL_LINE : REVEAL_SPEED_LINE)} id={tid("reveal-speed")} options={SPEEDS} words={SPEED_WORDS} value={settings.revealSpeed} onChange={(revealSpeed) => onChange({ revealSpeed })} />;
    case "revealWait":
      return <ChoiceRow title={title} detail={line(REVEAL_WAIT_LINE)} id={tid("reveal-wait")} options={REVEAL_WAIT_OPTIONS} words={REVEAL_WAIT_WORDS} value={settings.revealWait} onChange={(revealWait) => onChange({ revealWait })} />;
    case "reduceMotion":
      return <ChoiceRow title={title} detail={line(REDUCE_MOTION_LINE)} id={tid("reduce-motion")} options={REDUCE_MOTION_OPTIONS} words={REDUCE_MOTION_WORDS} value={settings.reduceMotion} onChange={(reduceMotion) => onChange({ reduceMotion })} />;
    case "spotlight":
      return <SettingSwitch roomy label={title} detail={line(SPOTLIGHT_LINE)} hint={SPOTLIGHT_LINE} value={settings.spotlight} onChange={(spotlight) => onChange({ spotlight })} testID={tid("spotlight")} />;
    case "haptics":
      return <SettingSwitch roomy label={title} detail={line(HAPTICS_LINE)} hint={HAPTICS_LINE} value={settings.haptics} onChange={(haptics) => onChange({ haptics })} testID={tid("haptics")} />;
    case "sounds":
      return <SettingSwitch roomy label={title} detail={line(SOUNDS_LINE)} hint={SOUNDS_LINE} value={settings.sounds} onChange={(sounds) => onChange({ sounds })} testID={tid("sounds")} />;
    case "soundVolume":
      return <VolumeSlider label={title} value={settings.soundVolume} dim={!settings.sounds} onChange={(soundVolume) => setVolume(onChange, soundVolume)} testID={tid("sound-volume")} />;
    case "music":
      return <SettingSwitch roomy label={title} detail={line(platformLine(MUSIC_LINE))} hint={platformLine(MUSIC_LINE)} value={settings.music} onChange={(music) => onChange({ music })} testID={tid("music")} />;
    case "musicVolume":
      return <VolumeSlider label={title} value={settings.musicVolume} dim={!settings.music} onChange={(musicVolume) => onChange({ musicVolume })} testID={tid("music-volume")} />;
    case "menuShuffle": {
      // With Music off the row is dimmed and says why, as the fog's does under Reduce motion.
      const shuffleLine = settings.music ? MENU_SHUFFLE_LINE : MUSIC_OFF_LINE;
      return <SettingSwitch roomy label={title} detail={line(shuffleLine)} hint={shuffleLine} dim={!settings.music} value={settings.menuShuffle} onChange={(menuShuffle) => onChange({ menuShuffle })} testID={tid("menu-shuffle")} />;
    }
    case "stopOtherAudio":
      return <SettingSwitch roomy label={title} detail={line(STOP_OTHER_AUDIO_LINE)} hint={STOP_OTHER_AUDIO_LINE} value={settings.stopOtherAudio} onChange={(stopOtherAudio) => onChange({ stopOtherAudio })} testID={tid("stop-other-audio")} />;
    case "guide":
      return <SettingSwitch roomy label={title} detail={line(GUIDE_LINE)} hint={GUIDE_LINE} value={settings.guide} onChange={(guide) => onChange({ guide, ...(guide ? { guideSeen: {} } : {}) })} testID={tid("guide")} />;
    case "stops":
      return <SettingSwitch roomy label={title} detail={line(STOPS_LINE)} hint={STOPS_LINE} value={settings.stopsOn} onChange={(stopsOn) => onChange({ stopsOn })} testID={tid("stops")} />;
    case "tableList":
      return <ChoiceRow title={title} detail={line(TABLE_LIST_DETAIL)} id={tid("table-list")} options={TABLE_LIST_OPTIONS} words={TABLE_LIST_WORDS} value={settings.tableAsList} onChange={(tableAsList) => onChange({ tableAsList })} />;
    case "confirmTime":
      return <ChoiceRow title={title} detail={line(CONFIRM_TIME_LINE)} id={tid("confirm-time")} options={CONFIRM_TIME_OPTIONS} words={CONFIRM_TIME_WORDS} value={settings.confirmTime} onChange={(confirmTime) => onChange({ confirmTime })} />;
    case "timingTips":
      return <SettingSwitch roomy label={title} detail={line(TIMING_TIPS_LINE)} hint={TIMING_TIPS_LINE} value={settings.timingTips} onChange={(timingTips) => onChange({ timingTips })} testID={tid("timing-tips")} />;
    case "awake":
      return <SettingSwitch roomy label={title} detail={line(platformLine(AWAKE_LINE))} hint={platformLine(AWAKE_LINE)} value={settings.keepAwake} onChange={(keepAwake) => onChange({ keepAwake })} testID={tid("awake")} />;
    case "casualDecks":
      return <SettingSwitch roomy label={title} detail={line(CASUAL_DECKS_LINE)} hint={CASUAL_DECKS_LINE} value={settings.casualDecks} onChange={(casualDecks) => onChange({ casualDecks })} testID={tid("casual-decks")} />;
    case "checkUpdates":
      return <SettingSwitch roomy label={title} detail={line(CHECK_LINE)} hint={CHECK_LINE} value={settings.checkUpdates} onChange={(checkUpdates) => onChange({ checkUpdates })} testID={tid("check-updates")} />;
    case "debugTools":
      return <SettingSwitch roomy label={title} detail={line(DEBUG_LINE)} hint={DEBUG_LINE} value={settings.debugTools} onChange={(debugTools) => onChange({ debugTools })} testID={tid("debug-tools")} />;
    case "feats":
      return <ChoiceRow title={title} detail={line(FEATS_LINE)} id={tid("feats")} options={FEATS_OPTIONS} words={FEATS_WORDS} value={settings.feats} onChange={(feats) => onChange({ feats })} />;
    case "featsProgress":
      return <ChoiceRow title={title} detail={settings.feats === "on" ? line(FEATS_PROGRESS_LINE) : FEATS_PROGRESS_OFF_LINE} id={tid("feats-progress")} options={ON_OFF} words={ON_OFF_WORDS} value={settings.featsProgress ? "on" : "off"} onChange={(next) => onChange({ featsProgress: next === "on" })} dim={settings.feats !== "on"} />;
    case "chat":
      return <SettingSwitch roomy label={title} detail={line(CHAT_LINE)} hint={CHAT_LINE} value={!settings.chatOff} onChange={(on) => onChange({ chatOff: !on })} testID={tid("online-chat")} />;
    case "chatPreview":
      return <SettingSwitch roomy label={title} detail={line(CHAT_PREVIEW_LINE)} hint={CHAT_PREVIEW_LINE} dim={settings.chatOff} value={settings.chatPreview} onChange={(chatPreview) => onChange({ chatPreview })} testID={tid("chat-preview")} />;
    case "marks":
      return <SettingSwitch roomy label={title} detail={line(MARKS_LINE)} hint={MARKS_LINE} value={settings.marksShown} onChange={(marksShown) => onChange({ marksShown })} testID={tid("marks")} />;
    case "markColor":
      return <ChoiceRow title={title} detail={line(MARK_COLOR_LINE)} id={tid("mark-color")} options={MARK_COLOR_OPTIONS} words={MARK_COLOR_WORDS} value={settings.markColor} onChange={(markColor) => onChange({ markColor })} dim={!settings.marksShown} />;
    case "peekReturn":
      return <SettingSwitch roomy label={title} detail={line(PEEK_RETURN_LINE)} hint={PEEK_RETURN_LINE} value={settings.peekReturn} onChange={(peekReturn) => onChange({ peekReturn })} testID={tid("peek-return")} />;
    case "decisionSound":
      return <SettingSwitch roomy label={title} detail={line(DECISION_SOUND_LINE)} hint={DECISION_SOUND_LINE} value={settings.decisionSound} onChange={(decisionSound) => onChange({ decisionSound })} testID={tid("decision-sound")} />;
    case "decisionHaptic":
      return <SettingSwitch roomy label={title} detail={line(DECISION_HAPTIC_LINE)} hint={DECISION_HAPTIC_LINE} value={settings.decisionHaptic} onChange={(decisionHaptic) => onChange({ decisionHaptic })} testID={tid("decision-haptic")} />;
    case "decisionNotify":
      return <DecisionNotifyRow title={title} on={settings.decisionNotify} onChange={(decisionNotify) => onChange({ decisionNotify })} testID={tid("decision-notify")} bare={bare === true} />;
    case "always":
      return (
        <SettingChoice title={title} detail={line(always.length > 0 ? ALWAYS_LINE : ALWAYS_EMPTY_LINE)} testID={tid("always")}>
          {always.length === 0 ? (
            <Text testID={tid("always-none")} className="text-label text-muted">
              {NONE_YET}
            </Text>
          ) : null}
          <View className="-mx-3 items-start">
            {always.map((row) => (
              <TextButton tone="accent" key={row.effectId} label={row.label} accessibilityLabel={`Ask again: ${row.label}`} testID={tid(`always-${row.effectId}`)} onPress={() => onChange({ alwaysUse: settings.alwaysUse.filter((effectId) => effectId !== row.effectId) })} />
            ))}
          </View>
        </SettingChoice>
      );
  }
}
