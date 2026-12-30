// The settings rows the Settings pages (src/screens/settings/view.tsx) and the table's settings panel (reading-panels.tsx) share (docs/design-system.md,
// Components and Settings): each setting's row, drawn by id, so a category page, a search result and the panel say the same thing. Which rows
// each draws is settings-catalog.ts; what a platform draws is settings-platform.ts. They live in src/play because src/play cannot import
// src/screens. `testPrefix` is `app-settings` on the Settings pages and `settings` on the panel.
import { View } from "react-native";
import type { ReactNode } from "react";

import { TextButton } from "../../ui/buttons.tsx";
import { ChoiceList } from "../../ui/choices/choice-list.tsx";
import { Segmented } from "../../ui/choices/segmented.tsx";
import { SettingSwitch } from "../../ui/setting-switch.tsx";
import { useSettingLine } from "../../ui/use-size-class.ts";
import { confirmTimeWords, featsWords, fogLine, fullCardWords, markColorWords, onOffWords, orientationWords, portraitSizeWords, qualityWords, reduceMotionWords, revealWaitWords, scaleWords, speedWords, strongOutlinesWords, tableListWords, tableLookWords, themeLabels, themeWords, titleFaceWords, contrastLine, type AlwaysRow } from "./settings-words.ts";
import { drawnFor, settingTitles, type SettingId } from "./settings-catalog.ts";
import { PLATFORM_CLAUSES, tableListDetail, useShortcutsOn } from "./settings-platform.ts";
import { DecisionNotifyRow } from "./rows/notify-row.tsx";
import { OpenRow } from "./music/open-row.tsx";
import { StartingResourcesRow } from "./rows/starting-resources-row.tsx";
import { playlistLine } from "../../ui/sound/own-music.ts";
import { playlistPlays } from "../../ui/sound/playlist.ts";
import { playSound } from "../../ui/sound/sound.ts";
import { VolumeSlider } from "../../ui/sound/volume-slider.tsx";
import { SPEEDS } from "../../ui/motion-tokens.ts";
import { useReduceMotion } from "../../ui/motion-run.ts";
import { LANGUAGE_NAMES, LANGUAGE_OPTIONS, useWords } from "../../ui/words/index.ts";
import { CARD_QUALITY_OPTIONS, FULL_CARD_OPTIONS, PORTRAIT_SIZE_OPTIONS, TABLE_LOOK_OPTIONS, CONFIRM_TIME_OPTIONS, FEATS_OPTIONS, MARK_COLOR_OPTIONS, MUSIC_SOURCE_OPTIONS, ORIENTATION_OPTIONS, PLAYLIST_ORDER_OPTIONS, REDUCE_MOTION_OPTIONS, REVEAL_WAIT_OPTIONS, STRONG_OUTLINES_OPTIONS, TABLE_LIST_OPTIONS, THEME_OPTIONS, TITLE_FACE_OPTIONS, UI_SCALE_OPTIONS, type TableSettings } from "../../ui/table-settings.ts";
import { useTheme } from "../../ui/theme.ts";
import { useUiScale } from "../../ui/ui-scale.ts";
import { Text } from "../../ui/text.tsx";

/** The menu languages, each named in itself: this row's and the Language page's (src/screens/settings/language/page.tsx). */
export function MenuLanguageList({ language, onChange, testID, accessibilityLabel, fill = false }: { language: TableSettings["language"]; onChange: (change: Partial<TableSettings>) => void; testID: string; accessibilityLabel: string; fill?: boolean }) {
  return <ChoiceList fill={fill} choices={LANGUAGE_OPTIONS.map((value) => ({ value, word: LANGUAGE_NAMES[value] }))} value={language} onChange={(next) => onChange({ language: next })} testIDPrefix={testID} accessibilityLabel={accessibilityLabel} />;
}

/** A choice row: its name and what it does over the control, or, on a Settings page outside compact, beside it (size-class.ts). */
export function SettingChoice({ title, detail, children, testID, dim = false }: { title: string; detail?: string | undefined; children: ReactNode; testID: string; dim?: boolean }) {
  const s = useUiScale();
  const line = useSettingLine();
  // `dim`: the setting has no effect now (as a switch's, setting-switch.tsx); it still saves.
  return (
    <View testID={testID} className="min-h-touch" style={{ paddingVertical: 10 * s, opacity: dim ? 0.75 : 1, ...(line ? line.box : { gap: 8 * s }) }}>
      <View style={line?.words}>
        <Text className="text-body font-semibold text-bone">{title}</Text>
        {detail ? (
          <Text className="text-label text-muted" style={{ marginTop: 2 * s }}>
            {detail}
          </Text>
        ) : null}
      </View>
      {line ? <View style={line.control}>{children}</View> : children}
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

// A new effects volume is written, then a sound plays at it, so the player hears what they chose.
function setVolume(onChange: (change: Partial<TableSettings>) => void, soundVolume: number): void {
  onChange({ soundVolume });
  playSound("ui.confirm");
}

/** The lists the Sound page opens. */
export type MusicPage = "playlist" | "scenarios";

type RowProps = {
  settings: TableSettings;
  onChange: (change: Partial<TableSettings>) => void;
  // The free Responses set to Always, by name: tap to have the table ask again.
  always: readonly AlwaysRow[];
  testPrefix: string;
  // Opens the list behind My playlist or Music by scenario: a Settings page's; the panel draws neither row.
  onOpen?: (page: MusicPage) => void;
  // How many scenarios Music by scenario shows with a piece of the player's own: the Settings pages count them, since the list is theirs.
  ownScenarios?: number;
};


/**
 * The rows `rows` names, in that order, each with what its name leaves out (a row whose name says it all has no line). Every change goes through `onChange`; the stored `uiScale` and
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
export function SettingRow({ id, settings, onChange, always, testPrefix, onOpen, ownScenarios = 0, bare }: RowProps & { id: SettingId; bare?: boolean }) {
  const tid = (name: string) => `${testPrefix}-${name}`;
  // A bare row draws its name and its control alone; a switch is still heard with its line (`hint`).
  const line = (text: string): string | undefined => (bare ? undefined : text);
  // The fog is already off under reduced motion: the row says so, dimmed, and still saves. On Rivendell it moves only the table's fog, and says so.
  const theme = useTheme();
  const reduced = useReduceMotion();
  const w = useWords();
  const shortcuts = useShortcutsOn();
  const title = settingTitles(w)[id];
  if (!drawnFor(id, settings)) return null;
  switch (id) {
    case "language":
      // Named in the chosen language; each option is named in itself. A list: a segmented switch holds four.
      return (
        <SettingChoice title={w.languageTitle} detail={line(w.languageLine)} testID={tid("language")}>
          <MenuLanguageList language={settings.language} onChange={onChange} testID={tid("language")} accessibilityLabel={w.languageTitle} />
        </SettingChoice>
      );
    case "theme":
      return <ChoiceRow title={title} detail={line(w.setLineTheme)} id={tid("theme")} options={THEME_OPTIONS} words={themeWords(w)} labels={themeLabels(w)} value={settings.theme} onChange={(theme) => onChange({ theme })} />;
    case "scale":
      return <ChoiceRow title={title} id={tid("scale")} options={UI_SCALE_OPTIONS} words={scaleWords(w)} value={settings.uiScale} onChange={(uiScale) => onChange({ uiScale })} />;
    case "orientation":
      return <ChoiceRow title={title} detail={line(w.setLineOrientation)} id={tid("orientation")} options={ORIENTATION_OPTIONS} words={orientationWords(w)} value={settings.orientation} onChange={(orientation) => onChange({ orientation })} />;
    case "contrast":
      return <ChoiceRow title={title} detail={line(contrastLine(w))} id={tid("contrast")} options={STRONG_OUTLINES_OPTIONS} words={strongOutlinesWords(w)} value={settings.highContrast} onChange={(highContrast) => onChange({ highContrast })} />;
    case "sphereTally":
      return <SettingSwitch roomy label={title} detail={line(w.setLineSphereTally)} hint={w.setLineSphereTally} value={settings.sphereTally} onChange={(sphereTally) => onChange({ sphereTally })} testID={tid("sphere-tally")} />;
    case "bothPlayers":
      return <SettingSwitch roomy label={title} detail={line(w.setLineBothPlayers)} hint={w.setLineBothPlayers} value={settings.bothPlayers} onChange={(bothPlayers) => onChange({ bothPlayers })} testID={tid("both-players")} />;
    case "titleFace":
      return <ChoiceRow title={title} detail={line(w.setLineTitleFace)} id={tid("title-face")} options={TITLE_FACE_OPTIONS} words={titleFaceWords(w)} value={settings.titleFace} onChange={(titleFace) => onChange({ titleFace })} />;
    case "quality":
      return <ChoiceRow title={title} detail={line(w.setLineQuality)} id={tid("quality")} options={CARD_QUALITY_OPTIONS} words={qualityWords(w)} value={settings.cardQuality} onChange={(cardQuality) => onChange({ cardQuality })} />;
    case "tableLook":
      return <ChoiceRow title={title} detail={line(w.setLineTableLook)} id={tid("table-look")} options={TABLE_LOOK_OPTIONS} words={tableLookWords(w)} value={settings.tableLook} onChange={(tableLook) => onChange({ tableLook })} />;
    case "portraitSize":
      return <ChoiceRow title={title} detail={line(w.setLinePortraitSize)} id={tid("portrait-size")} options={PORTRAIT_SIZE_OPTIONS} words={portraitSizeWords(w)} value={settings.portraitSize} onChange={(portraitSize) => onChange({ portraitSize })} />;
    case "fullCard":
      return <ChoiceRow title={title} detail={line(shortcuts ? w.setLineFullCard + w.setLineFullCardAlt : w.setLineFullCard)} id={tid("full-card")} options={FULL_CARD_OPTIONS} words={fullCardWords(w)} value={settings.fullCardWith} onChange={(fullCardWith) => onChange({ fullCardWith })} />;
    case "fog": {
      const fog = fogLine(w, theme, reduced, PLATFORM_CLAUSES.battery);
      return <SettingSwitch roomy label={title} detail={line(fog)} hint={fog} dim={reduced} value={settings.fogDrift} onChange={(fogDrift) => onChange({ fogDrift })} testID={tid("fog")} />;
    }
    case "speed":
      return <ChoiceRow title={title} detail={line(w.setLineSpeed)} id={tid("speed")} options={SPEEDS} words={speedWords(w)} value={settings.animationSpeed} onChange={(animationSpeed) => onChange({ animationSpeed })} />;
    case "revealSpeed":
      // Under reduced motion each revealed card is shown still: the speed then sets only how long it stays, and the row says so.
      return <ChoiceRow title={title} detail={reduced ? line(w.setLineRevealReduced) : undefined} id={tid("reveal-speed")} options={SPEEDS} words={speedWords(w)} value={settings.revealSpeed} onChange={(revealSpeed) => onChange({ revealSpeed })} />;
    case "revealWait":
      return <ChoiceRow title={title} detail={line(w.setLineRevealWait)} id={tid("reveal-wait")} options={REVEAL_WAIT_OPTIONS} words={revealWaitWords(w)} value={settings.revealWait} onChange={(revealWait) => onChange({ revealWait })} />;
    case "reduceMotion":
      return <ChoiceRow title={title} detail={line(w.setLineReduceMotion)} id={tid("reduce-motion")} options={REDUCE_MOTION_OPTIONS} words={reduceMotionWords(w)} value={settings.reduceMotion} onChange={(reduceMotion) => onChange({ reduceMotion })} />;
    case "spotlight":
      return <SettingSwitch roomy label={title} detail={line(w.setLineSpotlight)} hint={w.setLineSpotlight} value={settings.spotlight} onChange={(spotlight) => onChange({ spotlight })} testID={tid("spotlight")} />;
    case "haptics":
      return <SettingSwitch roomy label={title} hint={w.setLineHaptics} value={settings.haptics} onChange={(haptics) => onChange({ haptics })} testID={tid("haptics")} />;
    case "sounds":
      return <SettingSwitch roomy label={title} hint={w.setLineSounds} value={settings.sounds} onChange={(sounds) => onChange({ sounds })} testID={tid("sounds")} />;
    case "soundVolume":
      return <VolumeSlider label={title} value={settings.soundVolume} dim={!settings.sounds} onChange={(soundVolume) => setVolume(onChange, soundVolume)} testID={tid("sound-volume")} />;
    case "music": {
      const music = w.setLineMusic({ audio: PLATFORM_CLAUSES.audio });
      return <SettingSwitch roomy label={title} detail={line(music)} hint={music} value={settings.music} onChange={(music) => onChange({ music })} testID={tid("music")} />;
    }
    case "musicVolume":
      return <VolumeSlider label={title} value={settings.musicVolume} dim={!settings.music} onChange={(musicVolume) => onChange({ musicVolume })} testID={tid("music-volume")} />;
    case "musicSource": {
      const plays = settings.musicSource === "playlist" ? w.setLineMusicPlaylist : w.setLineMusicScore;
      // The panel says a line only where the choice does nothing: Music is off, or the playlist is empty, and is filled in Settings.
      const idle = bare && settings.musicSource === "playlist" && !playlistPlays(settings) ? w.setLineMusicPlaylistPick : undefined;
      return <ChoiceRow title={title} detail={settings.music ? (line(plays) ?? idle) : w.setLineMusicOff} id={tid("music-source")} options={MUSIC_SOURCE_OPTIONS} words={{ score: w.musicSourceScore, playlist: w.musicSourcePlaylist }} value={settings.musicSource} onChange={(musicSource) => onChange({ musicSource })} dim={!settings.music} />;
    }
    case "playlist":
      return <OpenRow title={title} detail={playlistLine(settings.playlist, w)} dim={!settings.music} onPress={() => onOpen?.("playlist")} testID={tid("playlist")} />;
    case "playlistOrder":
      return <ChoiceRow title={title} id={tid("playlist-order")} options={PLAYLIST_ORDER_OPTIONS} words={{ order: w.playlistInOrder, shuffle: w.playlistShuffle }} value={settings.playlistOrder} onChange={(playlistOrder) => onChange({ playlistOrder })} dim={!settings.music || !playlistPlays(settings)} />;
    case "scenarioMusic":
      return <OpenRow title={title} detail={w.scenarioMusicCount({ count: ownScenarios })} dim={!settings.music} onPress={() => onOpen?.("scenarios")} testID={tid("scenario-music")} />;
    case "menuShuffle": {
      // With Music off the row is dimmed and says why, as the fog's does under Reduce motion.
      const shuffleLine = settings.music ? w.setLineMenuShuffle : w.setLineMusicOff;
      return <SettingSwitch roomy label={title} detail={line(shuffleLine)} hint={shuffleLine} dim={!settings.music} value={settings.menuShuffle} onChange={(menuShuffle) => onChange({ menuShuffle })} testID={tid("menu-shuffle")} />;
    }
    case "stopOtherAudio":
      return <SettingSwitch roomy label={title} detail={line(w.setLineStopOtherAudio)} hint={w.setLineStopOtherAudio} value={settings.stopOtherAudio} onChange={(stopOtherAudio) => onChange({ stopOtherAudio })} testID={tid("stop-other-audio")} />;
    case "guide":
      return <SettingSwitch roomy label={title} detail={line(w.setLineGuide)} hint={w.setLineGuide} value={settings.guide} onChange={(guide) => onChange({ guide, ...(guide ? { guideSeen: {} } : {}) })} testID={tid("guide")} />;
    case "stops":
      return <SettingSwitch roomy label={title} detail={line(w.setLineStops)} hint={w.setLineStops} value={settings.stopsOn} onChange={(stopsOn) => onChange({ stopsOn })} testID={tid("stops")} />;
    case "tableList":
      return <ChoiceRow title={title} detail={line(tableListDetail(w))} id={tid("table-list")} options={TABLE_LIST_OPTIONS} words={tableListWords(w)} value={settings.tableAsList} onChange={(tableAsList) => onChange({ tableAsList })} />;
    case "confirmTime":
      return <ChoiceRow title={title} detail={line(w.setLineConfirmTime)} id={tid("confirm-time")} options={CONFIRM_TIME_OPTIONS} words={confirmTimeWords(w)} value={settings.confirmTime} onChange={(confirmTime) => onChange({ confirmTime })} />;
    case "timingTips":
      return <SettingSwitch roomy label={title} detail={line(w.setLineTimingTips)} hint={w.setLineTimingTips} value={settings.timingTips} onChange={(timingTips) => onChange({ timingTips })} testID={tid("timing-tips")} />;
    case "awake": {
      const awake = w.setLineAwake({ battery: PLATFORM_CLAUSES.battery });
      return <SettingSwitch roomy label={title} detail={line(awake)} hint={awake} value={settings.keepAwake} onChange={(keepAwake) => onChange({ keepAwake })} testID={tid("awake")} />;
    }
    case "casualDecks":
      return <SettingSwitch roomy label={title} detail={line(w.setLineCasualDecks)} hint={w.setLineCasualDecks} value={settings.casualDecks} onChange={(casualDecks) => onChange({ casualDecks })} testID={tid("casual-decks")} />;
    case "startingResources":
      return <StartingResourcesRow title={title} detail={line(w.setLineStartingResources)} on={settings.startingResources} onChange={(startingResources) => onChange({ startingResources })} testID={tid("starting-resources")} />;
    case "checkUpdates":
      return <SettingSwitch roomy label={title} detail={line(w.setLineCheckUpdates)} hint={w.setLineCheckUpdates} value={settings.checkUpdates} onChange={(checkUpdates) => onChange({ checkUpdates })} testID={tid("check-updates")} />;
    case "debugTools":
      return <SettingSwitch roomy label={title} detail={line(w.setLineDebugTools)} hint={w.setLineDebugTools} value={settings.debugTools} onChange={(debugTools) => onChange({ debugTools })} testID={tid("debug-tools")} />;
    case "feats":
      return <ChoiceRow title={title} detail={line(w.setLineFeats)} id={tid("feats")} options={FEATS_OPTIONS} words={featsWords(w)} value={settings.feats} onChange={(feats) => onChange({ feats })} />;
    case "featsProgress":
      return <ChoiceRow title={title} detail={settings.feats === "on" ? line(w.setLineFeatsProgress) : w.setLineFeatsProgressOff} id={tid("feats-progress")} options={ON_OFF} words={onOffWords(w)} value={settings.featsProgress ? "on" : "off"} onChange={(next) => onChange({ featsProgress: next === "on" })} dim={settings.feats !== "on"} />;
    case "chat":
      return <SettingSwitch roomy label={title} detail={line(w.setLineChat)} hint={w.setLineChat} value={!settings.chatOff} onChange={(on) => onChange({ chatOff: !on })} testID={tid("online-chat")} />;
    case "chatPreview":
      return <SettingSwitch roomy label={title} detail={line(w.setLineChatPreview)} hint={w.setLineChatPreview} dim={settings.chatOff} value={settings.chatPreview} onChange={(chatPreview) => onChange({ chatPreview })} testID={tid("chat-preview")} />;
    case "marks":
      return <SettingSwitch roomy label={title} detail={line(w.setLineMarks)} hint={w.setLineMarks} value={settings.marksShown} onChange={(marksShown) => onChange({ marksShown })} testID={tid("marks")} />;
    case "markColor":
      return <ChoiceRow title={title} id={tid("mark-color")} options={MARK_COLOR_OPTIONS} words={markColorWords(w)} value={settings.markColor} onChange={(markColor) => onChange({ markColor })} dim={!settings.marksShown} />;
    case "peekReturn":
      return <SettingSwitch roomy label={title} detail={line(w.setLinePeekReturn)} hint={w.setLinePeekReturn} value={settings.peekReturn} onChange={(peekReturn) => onChange({ peekReturn })} testID={tid("peek-return")} />;
    case "decisionSound":
      return <SettingSwitch roomy label={title} detail={line(w.setLineDecisionSound)} hint={w.setLineDecisionSound} value={settings.decisionSound} onChange={(decisionSound) => onChange({ decisionSound })} testID={tid("decision-sound")} />;
    case "decisionHaptic":
      return <SettingSwitch roomy label={title} detail={line(w.setLineDecisionHaptic)} hint={w.setLineDecisionHaptic} value={settings.decisionHaptic} onChange={(decisionHaptic) => onChange({ decisionHaptic })} testID={tid("decision-haptic")} />;
    case "decisionNotify":
      return <DecisionNotifyRow title={title} on={settings.decisionNotify} onChange={(decisionNotify) => onChange({ decisionNotify })} testID={tid("decision-notify")} bare={bare === true} />;
    case "always":
      return (
        <SettingChoice title={title} detail={line(always.length > 0 ? w.setLineAlways : w.setLineAlwaysEmpty)} testID={tid("always")}>
          {always.length === 0 ? (
            <Text testID={tid("always-none")} className="text-label text-muted">
              {w.setLineAlwaysNone}
            </Text>
          ) : null}
          <View className="-mx-3 items-start">
            {always.map((row) => (
              <TextButton tone="accent" key={row.effectId} label={row.label} accessibilityLabel={w.a11yAskAgain({ label: row.label })} testID={tid(`always-${row.effectId}`)} onPress={() => onChange({ alwaysUse: settings.alwaysUse.filter((effectId) => effectId !== row.effectId) })} />
            ))}
          </View>
        </SettingChoice>
      );
  }
}
