// The app's settings (docs/design-system-table.md, Overview, docs/design-system.md, Settings): the theme and the UI scale,
// haptics, sound effects, music and reduced motion, the card picture quality and the moving fog, keeping the screen awake, where the table stops to ask
// in a step's action window, the free Responses the player always uses, the readability options and the first-game guide. Kept in
// user.db by the screens (src/screens/settings/store.ts); a vanilla Zustand store here so src/play reads them without importing screens.
// A setting is the player's own standing answer, chosen on purpose: that is the confirmation an auto-pass or an auto-use
// stands on (brief, Screens, Table: no single tap sends an intent).
import { createStore } from "zustand/vanilla";

import { SPEEDS, type Speed } from "./motion-tokens.ts";
import { isMusicLoop, type MusicLoop } from "./sound/music-map.ts";
import { inListOrder } from "./sound/music-pieces.ts";
import { parseScenarioMusic, type ScenarioMusic } from "./sound/scenario-music.ts";
import { clampVolume } from "./sound/volume.ts";
import { CARD_TEXT_LANGUAGE_OPTIONS, LANGUAGE_OPTIONS, PICTURE_LANGUAGE_OPTIONS, type CardTextLanguage, type Language, type PictureLanguage } from "./words/languages.ts";

/** The step action windows the table can pass for the player, in round order (rail.ts names each). */
export const STOP_POINTS = ["resourceActions", "3.3", "3.4", "4.2", "5.2", "5.3", "6.2", "defense", "shadow", "damage", "end", "strike", "7.4"] as const;
export type StopPoint = (typeof STOP_POINTS)[number];

export type TableSettings = {
  // While on, a step window that is not a stop is passed for the player, unless a card usable there is new since the last stop.
  stopsOn: boolean;
  stops: readonly string[];
  // Effect ids of Responses with no cost and no choice that the player always uses (Sam Gamgee's ready, Pippin's draw).
  alwaysUse: readonly string[];
  // Strong outlines: effect pills and token counts drawn with stronger outlines. Auto turns them on with the phone's Increase Contrast
  // (iOS) or High contrast text (Android); Always and Off decide it. The key keeps its first name, when it was a switch (parseSettings).
  highContrast: StrongOutlinesOption;
  // The first-game guide: a line under the dock's title the first two times each step comes up.
  guide: boolean;
  // How many times the guide has explained each step.
  guideSeen: Readonly<Record<string, number>>;
  // Animation speed (src/ui/motion-tokens.ts, motionScale): Normal, Quick at 0.6 of every length or Slow at 1.5. Reduced motion snaps all three.
  // It moves every card, token and attack replay but a revealed encounter card's turn, which has its own speed (user request, 2026-12-06).
  animationSpeed: Speed;
  // Encounter reveal speed: the same three scales for a revealed encounter card's turn, large over the table (src/play/motion/reveal.ts).
  revealSpeed: Speed;
  // After each reveal: Continue moves on to the next revealed card by itself; Wait for a tap holds each one large until the player taps
  // Continue (src/play/motion/reveal-steps.ts; user request, 2026-12-06).
  revealWait: RevealWaitOption;
  // The combat spotlight (phase 24): when an attack deals or blocks damage the table plays it large. Off plays none, as reduced motion does.
  spotlight: boolean;
  // How large the whole UI draws: Small, Medium, Large or Extra large (ui-scale.ts holds the factors).
  uiScale: UiScaleOption;
  // Which way the app's screens stand on a phone or a tablet, the table aside, which is always in landscape (screen-orientation.ts): Auto (a phone in portrait, a tablet any way up),
  // Portrait or Landscape (issue 736: a handheld whose own screen is landscape). The web and the desktop draw no row for it.
  orientation: OrientationOption;
  // A buzz on the table's key moments. Off plays none.
  haptics: boolean;
  // Sound effects on the table's and the screens' moments (src/ui/sound/sound.ts). Off plays none; a bundle without the files plays none either.
  sounds: boolean;
  // How loud the sound effects play, 0 to 1 in steps of 5% (src/ui/sound/volume.ts).
  soundVolume: number;
  // The music (src/ui/sound/music.ts): Off plays none; a bundle without the loops plays none either.
  music: boolean;
  // How loud the music plays, 0 to 1 in steps of 5% (src/ui/sound/volume.ts).
  musicVolume: number;
  // Shuffle menu music: each tab and menu section plays a calm loop drawn at random from the bundled ones in place of the menu's loop
  // (src/ui/sound/menu-shuffle.ts). Off by default.
  menuShuffle: boolean;
  // Music source: the standard music of the menus and each scenario, or the player's pieces one after another in both (src/ui/sound/playlist.ts; user request, 2026-12-26).
  // An empty playlist plays the standard music.
  musicSource: MusicSourceOption;
  // The playlist's pieces, in the order the lists show them, and whether they play in that order or shuffled.
  playlist: readonly MusicLoop[];
  playlistOrder: PlaylistOrderOption;
  // The player's own piece for a scenario's calm table and for its fights, by scenario id (src/ui/sound/scenario-music.ts). It plays there whatever Music source says.
  scenarioMusic: ScenarioMusic;
  // On a phone, the app stops the audio of other apps when it opens and when it comes back to the front; off, its sounds mix with
  // that audio and its music waits for it (src/ui/sound/other-apps.ts; user decision, 2026-11-25).
  stopOtherAudio: boolean;
  // Reduced motion: follow the phone's setting, or always snap whatever the phone says.
  reduceMotion: ReduceMotionOption;
  // Keep the screen from sleeping while a table is open.
  keepAwake: boolean;
  // The language of the menus (src/ui/words, LANGUAGE_OPTIONS). It never changes the card pictures. The game's own sentences, the table's card names and the rules stay English.
  language: Language;
  // The language of the card pictures, on its own (user request, 2026-12-23): the pictures of that language that are on the device are drawn, and English for the rest. null until the player chooses one or downloads
  // one: any language picture on the device is then drawn (src/screens/images/lookup.ts).
  pictureLanguage: PictureLanguage | null;
  // The language of card names, traits and text on the card page and in the large view (user instruction, 2027-01-01). null until the player chooses one: it then follows the menus (shownCardTextLanguage).
  cardTextLanguage: CardTextLanguage | null;
  // The colors: Dark, Light, or whichever the phone is set to.
  theme: ThemeOption;
  // How sharp the table's and the hand's card pictures are kept: High at the phone's pixel ratio, Low at half of it (table-pictures.ts, pictureRatio).
  cardQuality: CardQualityOption;
  // How the table draws the cards in play: as cards, or as avatars (docs/design-system-table.md, Avatars). The layout and the canvas read it (layout.ts, table-canvas.native.tsx); Cards is the default.
  tableLook: TableLookOption;
  // How large the portraits are on the table, with the Portraits look: Small, Medium or Large. It scales the frames' starting size; a crowded table still takes them down to what fits (play/layout/avatar-rows.ts, portraitFactor).
  portraitSize: PortraitSizeOption;
  // The table's notice that suggests Portraits on a crowded table in the Full cards look (play/chrome/portraits-hint.ts): how many games the player answered Not now, and whether they tried Portraits from it. Never asked again after either ends it.
  portraitsHint: { notNow: number; tried: boolean; answeredIn: string };
  // How a mouse opens the full card of a card on the table, web and desktop only: On click (the click and the right click, as always) or also On hover, after a quarter of a second at rest (play/canvas/web/alt-look-events.ts).
  fullCardWith: FullCardOption;
  // Whether the fog behind every screen drifts. Off holds it still (src/screens/art/backdrop-drift.ts).
  fogDrift: boolean;
  // Show the table as a list: the reader table (the tray as the default path, the reader notes) follows the phone's screen reader, or is always on, for a
  // player whose Switch Control, Voice Control or Switch Access cannot reach a card drawn on the canvas. Native only (screen-reader.ts, useReaderMode).
  tableAsList: TableListOption;
  // Confirming choices: how long an armed two-tap button waits for its second tap (dock/armed-room.ts, armMs).
  confirmTime: ConfirmTimeOption;
  // Title font: Carved is Marcellus SC (small capitals) for every `font-display` text and the canvas's numbers; Plain is Barlow Semi Condensed semibold.
  titleFace: TitleFaceOption;
  // Keyword help: the table's card preview also draws a chip for each timing word the card's text opens a line with (When Revealed, Shadow, Forced, ...).
  timingTips: boolean;
  // Sphere totals: a row above the player deck with each sphere's glyph and the resources on that seat's cards of that sphere (user request, 2026-12-15).
  sphereTally: boolean;
  /** In a two-handed game a large window shows both players' halves of the table (docs/design-system-table.md, Both players). */
  bothPlayers: boolean;
  // Check for updates: each time it opens the app asks GitHub for its latest release and offers a later one (src/ui/update/offer.ts). On by default (user decision, 2026-11-17).
  checkUpdates: boolean;
  // Bug report tools: the table menu gains Copy game state, which copies the whole game, hidden cards included, as text for a bug report
  // (src/play/store/debug-snapshot.ts). Off by default.
  debugTools: boolean;
  // Feats (docs/design-system-feats.md, The settings for feats): On tells the feats a game earned at its end; Quiet tells nothing and keeps the Feats screen; Off hides the way in too. Feats are recorded in all three.
  feats: FeatsOption;
  // Progress at the end of a game: one line that names a counted feat the game moved. Off at first.
  featsProgress: boolean;
  // Casual deck size: a deck is ready to play with 30 cards, not the Rules Reference's 50 (docs/brief.md, Deckbuilding). Off by default.
  casualDecks: boolean;
  // Starting resources: the briefing offers a number of resources each hero starts with on Easy and Normal, a house rule (docs/design-system.md, Settings). Off by default; turning it on asks first.
  startingResources: boolean;
  // Table chat is off on this device (Settings, Online play): no line of the other player is read, shown or kept, and the Chat pill is gone. Off by default means chat is on (docs/architecture.md, Online session, Chat in the app).
  chatOff: boolean;
  // The one-line preview of a new chat message over the command column (screens/online/chat/pill.tsx). Off keeps the Chat pill's badge only. On by default.
  chatPreview: boolean;
  // The other player's live marks at an online table (docs/design-system-table.md, Live signals): the rings and name chips of what they look at, pick, move and point at, and the sign of an armed button. Off draws none of them. On by default.
  marksShown: boolean;
  // The colour of those marks: Blue (the default, the spirit blue), Green, Gold, Red or Purple (screens/online/signals/mark-colors.ts holds each theme's ring and chip).
  markColor: MarkColorOption;
  // While the player looks at the other player's area at an online table, the view stays there through every move (user request, 2026-12-16); on, it goes back to the player's own area when their decision comes.
  peekReturn: boolean;
  // The cue when a decision comes to the player at an online table (docs/architecture.md, Online session, The decision cue): one sound, one haptic tick, and a system notification while the window is hidden (web and desktop only; off at first, and turning it on asks the browser's permission).
  decisionSound: boolean;
  decisionHaptic: boolean;
  decisionNotify: boolean;
  // Tell the host when a player sits down at a table whose waiting room they left (docs/architecture.md, Online session, The sat-down notice). The switch is in the waiting room, not in Settings. null until the player
  // chooses: the notice is then on for a public table and off for a private one (`satNoticeOn`, src/screens/online/sat-down/decide.ts); a choice holds for both.
  satDownNotice: boolean | null;
};

export const UI_SCALE_OPTIONS = ["small", "medium", "large", "xlarge"] as const;
export type UiScaleOption = (typeof UI_SCALE_OPTIONS)[number];
export const ORIENTATION_OPTIONS = ["auto", "portrait", "landscape"] as const;
export type OrientationOption = (typeof ORIENTATION_OPTIONS)[number];
export const REDUCE_MOTION_OPTIONS = ["system", "always"] as const;
export type ReduceMotionOption = (typeof REDUCE_MOTION_OPTIONS)[number];
export const THEME_OPTIONS = ["dark", "light", "mordor", "system"] as const;
export type ThemeOption = (typeof THEME_OPTIONS)[number];
export const TABLE_LIST_OPTIONS = ["system", "always"] as const;
export type TableListOption = (typeof TABLE_LIST_OPTIONS)[number];
export const CONFIRM_TIME_OPTIONS = ["standard", "long", "none", "once"] as const;
export type ConfirmTimeOption = (typeof CONFIRM_TIME_OPTIONS)[number];
export const STRONG_OUTLINES_OPTIONS = ["system", "always", "off"] as const;
export type StrongOutlinesOption = (typeof STRONG_OUTLINES_OPTIONS)[number];
export const TITLE_FACE_OPTIONS = ["carved", "plain"] as const;
export type TitleFaceOption = (typeof TITLE_FACE_OPTIONS)[number];
export const REVEAL_WAIT_OPTIONS = ["auto", "tap"] as const;
export type RevealWaitOption = (typeof REVEAL_WAIT_OPTIONS)[number];
export const FEATS_OPTIONS = ["on", "quiet", "off"] as const;
export type FeatsOption = (typeof FEATS_OPTIONS)[number];
export const MARK_COLOR_OPTIONS = ["blue", "green", "gold", "red", "purple"] as const;
export type MarkColorOption = (typeof MARK_COLOR_OPTIONS)[number];
export const CARD_QUALITY_OPTIONS = ["high", "low"] as const;
export type CardQualityOption = (typeof CARD_QUALITY_OPTIONS)[number];
export const TABLE_LOOK_OPTIONS = ["cards", "avatars"] as const;
export type TableLookOption = (typeof TABLE_LOOK_OPTIONS)[number];
export const PORTRAIT_SIZE_OPTIONS = ["small", "medium", "large"] as const;
export type PortraitSizeOption = (typeof PORTRAIT_SIZE_OPTIONS)[number];
export const MUSIC_SOURCE_OPTIONS = ["score", "playlist"] as const;
export type MusicSourceOption = (typeof MUSIC_SOURCE_OPTIONS)[number];
export const PLAYLIST_ORDER_OPTIONS = ["order", "shuffle"] as const;
export type PlaylistOrderOption = (typeof PLAYLIST_ORDER_OPTIONS)[number];
export const FULL_CARD_OPTIONS = ["press", "hover"] as const;
export type FullCardOption = (typeof FULL_CARD_OPTIONS)[number];

/** Whether Strong outlines is in effect: On and Off decide it; Auto is on while the phone's Increase Contrast or High contrast text is. */
export function strongOutlines(option: StrongOutlinesOption, increaseContrast: boolean): boolean {
  if (option === "always") return true;
  return option === "system" && increaseContrast;
}

// The stops the video uses: after staging ("the golden action window") and before the shadow card turns.
export const DEFAULT_STOPS: readonly string[] = ["3.3", "shadow"];

export const DEFAULT_SETTINGS: TableSettings = { stopsOn: false, stops: DEFAULT_STOPS, alwaysUse: [], highContrast: "system", guide: true, guideSeen: {}, animationSpeed: "normal", revealSpeed: "normal", revealWait: "auto", spotlight: true, uiScale: "medium", orientation: "auto", haptics: true, sounds: true, soundVolume: 0.8, music: true, musicVolume: 0.5, menuShuffle: false, musicSource: "score", playlist: [], playlistOrder: "order", scenarioMusic: {}, stopOtherAudio: true, reduceMotion: "system", keepAwake: true, theme: "dark", cardQuality: "high", tableLook: "cards", portraitSize: "medium", portraitsHint: { notNow: 0, tried: false, answeredIn: "" }, fullCardWith: "press", fogDrift: true, tableAsList: "system", confirmTime: "standard", titleFace: "carved", timingTips: false, sphereTally: false, bothPlayers: false, checkUpdates: true, debugTools: false, casualDecks: false, startingResources: false, feats: "on", featsProgress: false, chatOff: false, chatPreview: true, marksShown: true, markColor: "blue", peekReturn: false, decisionSound: true, decisionHaptic: true, decisionNotify: false, language: "en", pictureLanguage: null, cardTextLanguage: null, satDownNotice: null };

// The notice's record read back: a count that is a whole number from 0 up, a flag, and the key of the game last answered Not now in (empty for none).
function portraitsHintOf(input: unknown): TableSettings["portraitsHint"] {
  const value = input != null && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const count = value.notNow;
  return { notNow: typeof count === "number" && Number.isInteger(count) && count >= 0 ? count : 0, tried: value.tried === true, answeredIn: typeof value.answeredIn === "string" ? value.answeredIn : "" };
}

/** Settings read back from storage: unknown keys dropped, missing ones defaulted, wrong types replaced. */
export function parseSettings(raw: unknown): TableSettings {
  const value = raw != null && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const strings = (input: unknown, fallback: readonly string[]): readonly string[] => (Array.isArray(input) && input.every((item) => typeof item === "string") ? input : fallback);
  const flag = (input: unknown, fallback: boolean): boolean => (typeof input === "boolean" ? input : fallback);
  const seen: Record<string, number> = {};
  if (value.guideSeen != null && typeof value.guideSeen === "object") {
    for (const [key, count] of Object.entries(value.guideSeen as Record<string, unknown>)) if (typeof count === "number") seen[key] = count;
  }
  return {
    stopsOn: flag(value.stopsOn, DEFAULT_SETTINGS.stopsOn),
    stops: strings(value.stops, DEFAULT_SETTINGS.stops).filter((stop) => (STOP_POINTS as readonly string[]).includes(stop)),
    alwaysUse: strings(value.alwaysUse, []),
    // An older build stored a switch: on is On, off is Auto.
    highContrast: value.highContrast === true ? "always" : (STRONG_OUTLINES_OPTIONS.find((option) => option === value.highContrast) ?? DEFAULT_SETTINGS.highContrast),
    guide: flag(value.guide, true),
    guideSeen: seen,
    animationSpeed: SPEEDS.find((speed) => speed === value.animationSpeed) ?? DEFAULT_SETTINGS.animationSpeed,
    // Saved before the reveals had a speed of their own: they keep the Animation speed they played at.
    revealSpeed: SPEEDS.find((speed) => speed === value.revealSpeed) ?? SPEEDS.find((speed) => speed === value.animationSpeed) ?? DEFAULT_SETTINGS.revealSpeed,
    revealWait: REVEAL_WAIT_OPTIONS.find((option) => option === value.revealWait) ?? DEFAULT_SETTINGS.revealWait,
    spotlight: flag(value.spotlight, true),
    uiScale: UI_SCALE_OPTIONS.find((option) => option === value.uiScale) ?? DEFAULT_SETTINGS.uiScale,
    orientation: ORIENTATION_OPTIONS.find((option) => option === value.orientation) ?? DEFAULT_SETTINGS.orientation,
    haptics: flag(value.haptics, DEFAULT_SETTINGS.haptics),
    sounds: flag(value.sounds, DEFAULT_SETTINGS.sounds),
    soundVolume: typeof value.soundVolume === "number" ? clampVolume(value.soundVolume) : DEFAULT_SETTINGS.soundVolume,
    music: flag(value.music, DEFAULT_SETTINGS.music),
    musicVolume: typeof value.musicVolume === "number" ? clampVolume(value.musicVolume) : DEFAULT_SETTINGS.musicVolume,
    menuShuffle: flag(value.menuShuffle, DEFAULT_SETTINGS.menuShuffle),
    musicSource: MUSIC_SOURCE_OPTIONS.find((option) => option === value.musicSource) ?? DEFAULT_SETTINGS.musicSource,
    // A piece this build does not know is dropped.
    playlist: inListOrder(strings(value.playlist, []).filter(isMusicLoop)),
    playlistOrder: PLAYLIST_ORDER_OPTIONS.find((option) => option === value.playlistOrder) ?? DEFAULT_SETTINGS.playlistOrder,
    scenarioMusic: parseScenarioMusic(value.scenarioMusic),
    stopOtherAudio: flag(value.stopOtherAudio, DEFAULT_SETTINGS.stopOtherAudio),
    reduceMotion: REDUCE_MOTION_OPTIONS.find((option) => option === value.reduceMotion) ?? DEFAULT_SETTINGS.reduceMotion,
    keepAwake: flag(value.keepAwake, DEFAULT_SETTINGS.keepAwake),
    theme: THEME_OPTIONS.find((option) => option === value.theme) ?? DEFAULT_SETTINGS.theme,
    language: LANGUAGE_OPTIONS.find((option) => option === value.language) ?? DEFAULT_SETTINGS.language,
    pictureLanguage: PICTURE_LANGUAGE_OPTIONS.find((option) => option === value.pictureLanguage) ?? null,
    cardTextLanguage: CARD_TEXT_LANGUAGE_OPTIONS.find((option) => option === value.cardTextLanguage) ?? null,
    cardQuality: CARD_QUALITY_OPTIONS.find((option) => option === value.cardQuality) ?? DEFAULT_SETTINGS.cardQuality,
    tableLook: TABLE_LOOK_OPTIONS.find((option) => option === value.tableLook) ?? DEFAULT_SETTINGS.tableLook,
    portraitSize: PORTRAIT_SIZE_OPTIONS.find((option) => option === value.portraitSize) ?? DEFAULT_SETTINGS.portraitSize,
    portraitsHint: portraitsHintOf(value.portraitsHint),
    fullCardWith: FULL_CARD_OPTIONS.find((option) => option === value.fullCardWith) ?? DEFAULT_SETTINGS.fullCardWith,
    fogDrift: flag(value.fogDrift, DEFAULT_SETTINGS.fogDrift),
    tableAsList: TABLE_LIST_OPTIONS.find((option) => option === value.tableAsList) ?? DEFAULT_SETTINGS.tableAsList,
    confirmTime: CONFIRM_TIME_OPTIONS.find((option) => option === value.confirmTime) ?? DEFAULT_SETTINGS.confirmTime,
    titleFace: TITLE_FACE_OPTIONS.find((option) => option === value.titleFace) ?? DEFAULT_SETTINGS.titleFace,
    timingTips: flag(value.timingTips, DEFAULT_SETTINGS.timingTips),
    sphereTally: flag(value.sphereTally, DEFAULT_SETTINGS.sphereTally),
    bothPlayers: flag(value.bothPlayers, DEFAULT_SETTINGS.bothPlayers),
    checkUpdates: flag(value.checkUpdates, DEFAULT_SETTINGS.checkUpdates),
    debugTools: flag(value.debugTools, DEFAULT_SETTINGS.debugTools),
    feats: FEATS_OPTIONS.find((option) => option === value.feats) ?? DEFAULT_SETTINGS.feats,
    featsProgress: flag(value.featsProgress, DEFAULT_SETTINGS.featsProgress),
    casualDecks: flag(value.casualDecks, DEFAULT_SETTINGS.casualDecks),
    startingResources: flag(value.startingResources, DEFAULT_SETTINGS.startingResources),
    chatOff: flag(value.chatOff, DEFAULT_SETTINGS.chatOff),
    chatPreview: flag(value.chatPreview, DEFAULT_SETTINGS.chatPreview),
    marksShown: flag(value.marksShown, DEFAULT_SETTINGS.marksShown),
    markColor: MARK_COLOR_OPTIONS.find((option) => option === value.markColor) ?? DEFAULT_SETTINGS.markColor,
    peekReturn: flag(value.peekReturn, DEFAULT_SETTINGS.peekReturn),
    decisionSound: flag(value.decisionSound, DEFAULT_SETTINGS.decisionSound),
    decisionHaptic: flag(value.decisionHaptic, DEFAULT_SETTINGS.decisionHaptic),
    decisionNotify: flag(value.decisionNotify, DEFAULT_SETTINGS.decisionNotify),
    satDownNotice: typeof value.satDownNotice === "boolean" ? value.satDownNotice : null,
  };
}

/** Every setting back to its default, except the guide's count and the Portraits notice's record: the guide switches back on, but steps already seen twice do not replay, nor does a notice already answered. */
export function restoreDefaults(settings: TableSettings): TableSettings {
  return { ...DEFAULT_SETTINGS, guideSeen: settings.guideSeen, portraitsHint: settings.portraitsHint };
}

export type SettingsState = { settings: TableSettings; update: (change: Partial<TableSettings>) => void; hydrate: (settings: TableSettings) => void };

/** The app's one settings store. The screens hydrate it from user.db and write each change back. */
export const tableSettings = createStore<SettingsState>()((set, get) => ({
  settings: DEFAULT_SETTINGS,
  update: (change) => set({ settings: { ...get().settings, ...change } }),
  hydrate: (settings) => set({ settings }),
}));

/** A stop toggled on or off, kept in round order. */
export function toggleStop(stops: readonly string[], point: string): readonly string[] {
  const next = stops.includes(point) ? stops.filter((stop) => stop !== point) : [...stops, point];
  return STOP_POINTS.filter((stop) => next.includes(stop));
}

/** A free Response set to Always, or back to asking. */
export function toggleAlways(always: readonly string[], effectId: string): readonly string[] {
  return always.includes(effectId) ? always.filter((id) => id !== effectId) : [...always, effectId];
}
