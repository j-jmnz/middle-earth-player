// How Settings is laid out (docs/design-system.md, Settings; user decision, 2026-11-21): the settings by id, the categories that hold
// them, the groups of rows the table's settings panel keeps, the search over names, details and the words players use, and the quick presets
// that change several settings at once. Pure, so a test reads it; the rows themselves are drawn by setting-row.tsx.
import { FULL_CARD_LINE, PORTRAIT_SIZE_LINE, TABLE_LOOK_LINE, TABLE_LOOK_WORDS, REVEAL_SPEED_LINE, REVEAL_WAIT_LINE, MUSIC_LINE, MENU_SHUFFLE_LINE, STOP_OTHER_AUDIO_LINE, SOUNDS_LINE, CONTRAST_LINE, CONFIRM_TIME_LINE, FOG_LINE, GUIDE_LINE, HAPTICS_LINE, PERFORMANCE_LINE, QUALITY_LINE, QUALITY_WORDS, REDUCE_MOTION_LINE, REDUCE_MOTION_WORDS, SCALE_LINE, SCALE_WORDS, SPEED_LINE, SPEED_WORDS, SPOTLIGHT_LINE, STOPS_LINE, STRONG_OUTLINES_WORDS, TABLE_LIST_LINE, TABLE_LIST_WORDS, THEME_LINE, THEME_WORDS, TIMING_TIPS_LINE, SPHERE_TALLY_LINE, TITLE_FACE_LINE, TITLE_FACE_WORDS, ALWAYS_EMPTY_LINE, AWAKE_LINE, CASUAL_DECKS_LINE, DEBUG_LABEL, DEBUG_LINE, FEATS_LINE, FEATS_PROGRESS_LINE, CHAT_LINE, CHAT_PREVIEW_LINE, MARKS_LINE, MARK_COLOR_LINE, MARK_COLOR_WORDS, PEEK_RETURN_LINE, DECISION_SOUND_LINE, DECISION_HAPTIC_LINE, DECISION_NOTIFY_LINE } from "./settings-words.ts";
import type { TableSettings } from "../../ui/table-settings.ts";
import { CHECK_LABEL, CHECK_LINE } from "../../ui/update/offer.ts";
import { volumeWords } from "../../ui/sound/volume.ts";

export type SettingId =
  | "theme"
  | "scale"
  | "contrast"
  | "sphereTally"
  | "titleFace"
  | "quality"
  | "tableLook"
  | "portraitSize"
  | "fullCard"
  | "fog"
  | "speed"
  | "revealSpeed"
  | "revealWait"
  | "reduceMotion"
  | "spotlight"
  | "haptics"
  | "sounds"
  | "soundVolume"
  | "music"
  | "musicVolume"
  | "menuShuffle"
  | "stopOtherAudio"
  | "guide"
  | "stops"
  | "tableList"
  | "confirmTime"
  | "timingTips"
  | "awake"
  | "casualDecks"
  | "always"
  | "checkUpdates"
  | "debugTools"
  | "feats"
  | "featsProgress"
  | "chat"
  | "chatPreview"
  | "marks"
  | "markColor"
  | "peekReturn"
  | "decisionSound"
  | "decisionHaptic"
  | "decisionNotify";

export type CategoryId = "look" | "motion" | "sound" | "playing" | "accessibility" | "performance" | "saves" | "storage" | "online" | "community" | "updates" | "about";

// What a platform draws: the web and the desktop have a mouse (Show the full card); the phone has haptics and leaves Show the table as a list out of a web build that has no canvas; the sound effects and the
// music show only in a bundle packed with their files (src/ui/sound/sound.ts, music.ts); Saves is where the app backs up its own saves; Storage is where the app downloads its
// files, the web app (settings-platform.ts).
export type SettingsPlatform = { haptics: boolean; notices?: boolean; tableList: boolean; saves: boolean; storage: boolean; computer: boolean; sounds: boolean; music: boolean; storageSummary?: string; accounts?: boolean; statistics?: boolean; onlinePlay?: boolean; mouse?: boolean };

// The words that find the Saves page for its Online save group. They are searched only where the platform says the account server is live (`accounts`, set by screens/settings/platform.ts),
// so a player finds no trace of accounts before it is.
const ACCOUNT_WORDS = "account sign in online cloud google discord sync";

// The name of each setting and what the search reads besides its detail: the words a player may type for it.
export const SETTING_TITLES: Readonly<Record<SettingId, string>> = {
  theme: "Theme",
  scale: "Text and button size",
  contrast: "Strong outlines",
  sphereTally: "Sphere totals",
  titleFace: "Title font",
  quality: "Card picture quality",
  tableLook: "Cards in play",
  portraitSize: "Portrait size",
  fullCard: "Show the full card",
  fog: "Moving background",
  speed: "Animation speed",
  revealSpeed: "Encounter reveal speed",
  revealWait: "After each reveal",
  reduceMotion: "Reduce motion",
  spotlight: "Attack replays",
  haptics: "Vibration",
  sounds: "Sound effects",
  soundVolume: "Sound effects volume",
  music: "Music",
  musicVolume: "Music volume",
  menuShuffle: "Shuffle menu music",
  stopOtherAudio: "Pause other apps' audio",
  guide: "Beginner hints",
  stops: "Pause to play cards",
  tableList: "Show the table as a list",
  confirmTime: "Confirming choices",
  timingTips: "Keyword help",
  awake: "Keep screen on",
  casualDecks: "Casual deck size",
  always: "Automatic Responses",
  checkUpdates: CHECK_LABEL,
  debugTools: DEBUG_LABEL,
  feats: "Feats",
  featsProgress: "Progress at the end of a game",
  chat: "Table chat",
  chatPreview: "New message preview",
  marks: "Other player's marks",
  markColor: "Colour of their marks",
  peekReturn: "Back to your area on your turn",
  decisionSound: "Sound for my decision",
  decisionHaptic: "Haptic for my decision",
  decisionNotify: "Notify me when the window is hidden",
};

const SETTING_DETAILS: Readonly<Record<SettingId, string>> = {
  theme: THEME_LINE,
  scale: SCALE_LINE,
  contrast: CONTRAST_LINE,
  sphereTally: SPHERE_TALLY_LINE,
  titleFace: TITLE_FACE_LINE,
  quality: QUALITY_LINE,
  tableLook: TABLE_LOOK_LINE,
  portraitSize: PORTRAIT_SIZE_LINE,
  fullCard: FULL_CARD_LINE,
  fog: FOG_LINE,
  speed: SPEED_LINE,
  revealSpeed: REVEAL_SPEED_LINE,
  revealWait: REVEAL_WAIT_LINE,
  reduceMotion: REDUCE_MOTION_LINE,
  spotlight: SPOTLIGHT_LINE,
  haptics: HAPTICS_LINE,
  sounds: SOUNDS_LINE,
  soundVolume: "",
  music: MUSIC_LINE,
  musicVolume: "",
  menuShuffle: MENU_SHUFFLE_LINE,
  stopOtherAudio: STOP_OTHER_AUDIO_LINE,
  guide: GUIDE_LINE,
  stops: STOPS_LINE,
  tableList: TABLE_LIST_LINE,
  confirmTime: CONFIRM_TIME_LINE,
  timingTips: TIMING_TIPS_LINE,
  awake: AWAKE_LINE,
  casualDecks: CASUAL_DECKS_LINE,
  always: ALWAYS_EMPTY_LINE,
  checkUpdates: CHECK_LINE,
  debugTools: DEBUG_LINE,
  feats: FEATS_LINE,
  featsProgress: FEATS_PROGRESS_LINE,
  chat: CHAT_LINE,
  chatPreview: CHAT_PREVIEW_LINE,
  marks: MARKS_LINE,
  markColor: MARK_COLOR_LINE,
  peekReturn: PEEK_RETURN_LINE,
  decisionSound: DECISION_SOUND_LINE,
  decisionHaptic: DECISION_HAPTIC_LINE,
  decisionNotify: DECISION_NOTIFY_LINE,
};

export const SETTING_KEYWORDS: Readonly<Record<SettingId, string>> = {
  theme: "dark light mordor red fire night mode colour color appearance",
  scale: "ui scale interface text size font big bigger larger small zoom",
  contrast: "contrast outline border see visibility",
  sphereTally: "sphere spheres resources resource tokens total totals colour color blind colorblind colourblind symbol icon leadership tactics spirit lore",
  titleFace: "title face title style font typeface letters readable dyslexia",
  quality: "card pictures graphics resolution memory sharp blurry lag slow stutter",
  tableLook: "portraits avatars full cards frames table view look display stats picture",
  portraitSize: "portraits avatars size small medium large bigger smaller frames table view",
  fullCard: "mouse hover click press large full card preview enlarge zoom pointer desktop",
  fog: "background animation fog mist embers moving lag stutter",
  speed: "animation fast faster quick slow slower",
  revealSpeed: "encounter deck reveal revealed staging card animation fast faster quick slow slower read",
  revealWait: "encounter deck reveal revealed staging card tap confirm continue wait pause read own pace",
  reduceMotion: "animation motion sickness still",
  spotlight: "combat spotlight attack damage replay animation",
  haptics: "haptics vibrate vibration buzz rumble feedback",
  sounds: "audio sfx click noise mute quiet",
  soundVolume: "effects volume audio sfx loud quiet louder softer",
  music: "audio soundtrack score song film mute quiet",
  musicVolume: "audio soundtrack score loud quiet louder softer",
  menuShuffle: "audio soundtrack score song random randomize randomise shuffle variety different playlist mix",
  stopOtherAudio: "stop other audio music podcast spotify apps background mix pause interrupt",
  guide: "first-game first game guide tutorial help hint learn new beginner",
  stops: "stops on pause stop step skip pass auto",
  tableList: "table as a list screen reader voiceover talkback blind switch keyboard text",
  confirmTime: "confirm time double tap second tap motor one press one tap single click space",
  timingTips: "explain timing words rules keyword help chip label tooltip",
  awake: "keep screen awake sleep lock dim",
  casualDecks: "deck minimum fifty thirty small short deckbuilding rule limit restriction",
  always: "responses used every time always use response auto automatic ask again sam pippin",
  checkUpdates: "check for new versions update version release github",
  debugTools: "debug tools bug report developer copy game state",
  feats: "feats achievement achievements badge badges trophy trophies award earned",
  featsProgress: "feats achievement achievements badge progress counted end of a game line",
  chat: "online chat messages talk text mute off",
  chatPreview: "online chat message preview popup notification new line",
  marks: "online signals indicators marks rings cursor pointer other player hover look point",
  markColor: "online signals indicators marks rings colour color blue green gold red purple",
  peekReturn: "online peek view other player area back return own turn decision follow jump",
  decisionSound: "online your turn decision sound beep chime alert other player moved",
  decisionHaptic: "online your turn decision haptic vibration buzz tick alert other player moved",
  decisionNotify: "online your turn decision notification notify system desktop window hidden tab background alert permission",
};

export type Category = {
  id: CategoryId;
  title: string;
  // A line under the page's title that says what the whole category is for.
  note?: string;
  rows: readonly SettingId[];
  // The words a search for the category itself matches, besides its title.
  words: string;
};

export const ACCESSIBILITY_LINE = "Settings for seeing, tapping and motion. Some also appear in other categories.";

// The categories in order. A setting is in one category, its home; Accessibility also lists the ones that help with sight, touch or motion.
export const CATEGORIES: readonly Category[] = [
  { id: "look", title: "Appearance", rows: ["theme", "scale", "titleFace", "contrast", "sphereTally", "tableLook", "portraitSize", "fullCard"], words: "look display" },
  { id: "motion", title: "Animation and feedback", rows: ["speed", "revealSpeed", "revealWait", "reduceMotion", "spotlight", "haptics"], words: "motion feel" },
  { id: "sound", title: "Sound", rows: ["sounds", "soundVolume", "music", "musicVolume", "menuShuffle", "stopOtherAudio"], words: "audio volume" },
  { id: "playing", title: "Gameplay", rows: ["guide", "stops", "timingTips", "confirmTime", "awake", "casualDecks", "always", "feats", "featsProgress"], words: "playing game table play" },
  { id: "accessibility", title: "Accessibility", note: ACCESSIBILITY_LINE, rows: ["tableList", "scale", "contrast", "sphereTally", "reduceMotion", "confirmTime"], words: "a11y access" },
  { id: "performance", title: "Performance", note: PERFORMANCE_LINE, rows: ["quality", "fog"], words: "battery speed slow lag stutter hot" },
  { id: "saves", title: "Saves", rows: [], words: "backup back up restore export import file" },
  { id: "storage", title: "Storage", rows: [], words: "pictures download offline storage music booklets space" },
  { id: "online", title: "Online play", words: "online play table name display block blocked players unblock account chat marks", rows: ["chat", "chatPreview", "marks", "markColor", "peekReturn", "decisionSound", "decisionHaptic", "decisionNotify"] },
  { id: "community", title: "Community", words: "community statistics privacy analytics count share players games signal community", rows: [] },
  { id: "updates", title: "Updates", rows: ["checkUpdates"], words: "version update updates new release check now restart download" },
  { id: "about", title: "About", rows: ["debugTools"], words: "version privacy support credits licence license restore defaults reset" },
];

export type PanelGroup = { id: "online" | "display" | "pace" | "help" | "sound" | "performance"; title: string; rows: readonly SettingId[] };

// The online table's rows: the panel draws them first at an online table only (panelGroupsFor), and Settings draws them on its Online play page.
export const ONLINE_ROWS: readonly SettingId[] = ["chat", "chatPreview", "marks", "markColor", "peekReturn", "decisionSound", "decisionHaptic", "decisionNotify"];
const ONLINE_GROUP: PanelGroup = { id: "online", title: "Online table", rows: ONLINE_ROWS };

// The rows the table's settings panel keeps, in groups with a heading each: the settings whose need a player notices during a game and whose
// result the table shows at once. The rest is one tap away in All settings; the table's own rail and Pauses panel hold the pauses.
export const PANEL_GROUPS: readonly PanelGroup[] = [
  { id: "display", title: "Display", rows: ["tableLook", "portraitSize", "scale", "sphereTally", "fullCard"] },
  { id: "pace", title: "Pace", rows: ["speed", "revealSpeed", "revealWait", "spotlight", "confirmTime"] },
  { id: "help", title: "Help", rows: ["guide", "timingTips", "always"] },
  { id: "sound", title: "Sound and feedback", rows: ["sounds", "soundVolume", "music", "musicVolume", "haptics"] },
  { id: "performance", title: "Performance", rows: ["quality", "fog"] },
];

/**
 * The panel's rows whose name says what they do: there they draw no line under the name, which keeps the panel short on a phone held sideways. The Settings pages still say every line.
 * After each reveal, Confirming choices, Keyword help, Moving background and Automatic Responses keep theirs: the name alone does not say what changes.
 */
export const PANEL_BARE_ROWS: readonly SettingId[] = ["speed", "revealSpeed", "spotlight", "sounds", "music", "haptics", "guide", "scale", "quality", "tableLook", "portraitSize"];

// The sound group's heading names what the platform draws under it: the sounds, the vibration (a phone's), or both.
function soundTitle(rows: readonly SettingId[]): string {
  const feedback = rows.includes("haptics");
  if (!feedback) return "Sound";
  return rows.length > 1 ? "Sound and feedback" : "Feedback";
}
export const PANEL_ROWS: readonly SettingId[] = PANEL_GROUPS.flatMap((group) => group.rows);

export function categoryOf(id: CategoryId): Category {
  const category = CATEGORIES.find((each) => each.id === id);
  if (!category) throw new Error(`No settings category ${id}`);
  return category;
}

/** The first category that lists a setting: where the search says it lives. */
export function homeOf(id: SettingId): CategoryId {
  return (CATEGORIES.find((each) => each.rows.includes(id)) ?? categoryOf("about")).id;
}

/** Whether the platform draws a setting. */
export function shown(id: SettingId, platform: SettingsPlatform): boolean {
  if (id === "haptics" || id === "decisionHaptic") return platform.haptics;
  // A system notification is the web's and the desktop's (settings-platform.canvaskit.ts).
  if (id === "decisionNotify") return platform.notices === true;
  if (id === "tableList") return platform.tableList;
  // A mouse is on the web and the desktop only (settings-platform.canvaskit.ts).
  if (id === "fullCard") return platform.mouse === true;
  if (id === "sounds" || id === "soundVolume" || id === "decisionSound") return platform.sounds;
  if (id === "music" || id === "musicVolume" || id === "menuShuffle") return platform.music;
  // Only a phone can stop another app's audio, and only an app that plays something has a reason to.
  if (id === "stopOtherAudio") return !platform.computer && (platform.sounds || platform.music);
  return true;
}

/** Whether a row is drawn with the player's settings: Portrait size only while Cards in play is Portraits (it does nothing in the Cards look). The page and the panel skip a row that is not. */
export function drawnFor(id: SettingId, settings: TableSettings): boolean {
  return id !== "portraitSize" || settings.tableLook === "avatars";
}

/** The categories the platform shows: Saves only where the app backs up its own saves, Storage only where it downloads its files, Sound only in a bundle with sounds or music, Online play only where online play is live (`onlinePlay`), Community only once the stats server is live (`statistics`, screens/settings/platform.ts). */
export function categoriesFor(platform: SettingsPlatform): readonly Category[] {
  return CATEGORIES.filter((each) => (each.id !== "saves" || platform.saves) && (each.id !== "storage" || platform.storage) && (each.id !== "sound" || platform.sounds || platform.music) && (each.id !== "online" || platform.onlinePlay === true) && (each.id !== "community" || platform.statistics === true));
}

/** The rows of a category, or of the panel, that the platform draws. */
export function rowsFor(rows: readonly SettingId[], platform: SettingsPlatform): SettingId[] {
  return rows.filter((id) => shown(id, platform));
}

/**
 * The panel's groups as the platform draws them: Automatic Responses only while a Response is set to Always use (an empty list gives the
 * player nothing to do at the table; its Settings page still draws it), and no group whose rows are all left out; the sound group is headed by what is left of it. `draws` is the
 * platform's rowsFor (the web's leaves more out). At an online table (`online`) the Online table group comes first.
 */
export function panelGroupsFor(platform: SettingsPlatform, hasAlways: boolean, online = false, draws: (rows: readonly SettingId[], platform: SettingsPlatform) => SettingId[] = rowsFor): PanelGroup[] {
  return (online ? [ONLINE_GROUP, ...PANEL_GROUPS] : PANEL_GROUPS).map((group) => {
    const rows = draws(group.rows, platform).filter((id) => id !== "always" || hasAlways);
    return { ...group, rows, title: group.id === "sound" ? soundTitle(rows) : group.title };
  }).filter((group) => group.rows.length > 0);
}

const onOff = (value: boolean): string => (value ? "on" : "off");

/** The line under a category's name in the list: what it is set to now. Updates' line is the screen's (it reads the version). */
export function categorySummary(id: CategoryId, settings: TableSettings, platform: SettingsPlatform): string {
  switch (id) {
    case "look":
      return `${THEME_WORDS[settings.theme]} · ${SCALE_WORDS[settings.uiScale]} text · ${TITLE_FACE_WORDS[settings.titleFace]} titles · ${TABLE_LOOK_WORDS[settings.tableLook]}`;
    case "motion": {
      // The reveals' own speed only when it is not the Animation speed, and whether they wait for a tap.
      const parts = [`${SPEED_WORDS[settings.animationSpeed]} speed`];
      if (settings.revealSpeed !== settings.animationSpeed) parts.push(`${SPEED_WORDS[settings.revealSpeed]} reveals`);
      if (settings.revealWait === "tap") parts.push("Reveals wait");
      parts.push(`Replays ${onOff(settings.spotlight)}`);
      if (platform.haptics) parts.push(`Vibration ${onOff(settings.haptics)}`);
      return parts.join(" · ");
    }
    case "sound": {
      const parts: string[] = [];
      if (platform.sounds) parts.push(settings.sounds ? `Effects ${volumeWords(settings.soundVolume)}` : "Effects off");
      if (platform.music) parts.push(settings.music ? `Music ${volumeWords(settings.musicVolume)}` : "Music off");
      return parts.join(" · ");
    }
    case "playing":
      return `Hints ${onOff(settings.guide)} · Pauses ${onOff(settings.stopsOn)} · Keyword help ${onOff(settings.timingTips)}`;
    case "accessibility": {
      const parts = platform.tableList ? [`List: ${TABLE_LIST_WORDS[settings.tableAsList]}`] : [`Reduce motion: ${REDUCE_MOTION_WORDS[settings.reduceMotion]}`];
      parts.push(`Outlines: ${STRONG_OUTLINES_WORDS[settings.highContrast]}`);
      return parts.join(" · ");
    }
    case "performance":
      return `${QUALITY_WORDS[settings.cardQuality]} quality · Background ${onOff(settings.fogDrift)}`;
    case "saves":
      return "Back up and restore";
    case "storage":
      return platform.storageSummary ?? "Card pictures, music and booklets";
    case "online":
      return `Chat ${onOff(!settings.chatOff)} · Marks ${settings.marksShown ? MARK_COLOR_WORDS[settings.markColor] : "off"} · Name, reminders, blocked players`;
    case "community":
      return "Player count and shared games";
    case "updates":
      return "Version, Check now";
    case "about":
      return "Credits, privacy, support";
  }
}

export type SearchHit = { kind: "setting"; id: SettingId; home: CategoryId } | { kind: "category"; id: CategoryId };

const words = (text: string): string[] => text.toLowerCase().split(/\s+/).filter(Boolean);

/**
 * The settings and categories a query finds. Every word of the query must appear in a setting's name, detail, search words or home
 * category's name; a setting whose name holds the query comes first, then the rest in category order. A category is found by its own
 * name or words, after the settings. An empty query finds nothing.
 */
export function searchSettings(query: string, platform: SettingsPlatform): SearchHit[] {
  const asked = words(query);
  if (asked.length === 0) return [];
  const matches = (text: string) => {
    const lower = text.toLowerCase();
    return asked.every((word) => lower.includes(word));
  };
  const seen = new Set<SettingId>();
  const named: SearchHit[] = [];
  const described: SearchHit[] = [];
  for (const category of categoriesFor(platform)) {
    for (const id of rowsFor(category.rows, platform)) {
      if (seen.has(id)) continue;
      seen.add(id);
      const home = homeOf(id);
      const title = SETTING_TITLES[id];
      if (matches(title)) named.push({ kind: "setting", id, home });
      else if (matches(`${title} ${SETTING_DETAILS[id]} ${SETTING_KEYWORDS[id]} ${categoryOf(home).title}`)) described.push({ kind: "setting", id, home });
    }
  }
  const categories: SearchHit[] = categoriesFor(platform)
    .filter((category) => matches(`${category.title} ${category.words}${category.id === "saves" && platform.accounts === true ? ` ${ACCOUNT_WORDS}` : ""}`))
    .map((category) => ({ kind: "category", id: category.id }));
  return [...named, ...described, ...categories];
}

export type QuickSetup = { id: "read" | "calm" | "light"; title: string; line: string; change: Partial<TableSettings> };

/**
 * The quick presets: each changes several settings at once, and every setting stays its own after. A computer has no battery, so its
 * third preset eases a slow computer and leaves Keep screen on alone.
 */
export function quickSetups(platform: SettingsPlatform): readonly QuickSetup[] {
  const light: QuickSetup = platform.computer
    ? { id: "light", title: "Run smoother", line: "Lower picture quality and no moving background, for a slow computer.", change: { cardQuality: "low", fogDrift: false } }
    : { id: "light", title: "Save battery", line: "Lower picture quality, no moving background, and the screen can turn off.", change: { cardQuality: "low", fogDrift: false, keepAwake: false } };
  return [
    { id: "read", title: "Easier to read", line: "Large text, plain titles and stronger outlines.", change: { uiScale: "large", titleFace: "plain", highContrast: "always" } },
    { id: "calm", title: "Calm table", line: "Less animation, no attack replays and more time to confirm.", change: { reduceMotion: "always", spotlight: false, confirmTime: "long" } },
    light,
  ];
}

/** Whether every setting a quick preset changes already has its value. */
export function setupInUse(settings: TableSettings, setup: QuickSetup): boolean {
  return Object.entries(setup.change).every(([key, value]) => settings[key as keyof TableSettings] === value);
}
