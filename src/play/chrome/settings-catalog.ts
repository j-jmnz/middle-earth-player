// How Settings is laid out (docs/design-system.md, Settings; user decision, 2026-11-21): the settings by id, the categories that hold
// them, the groups of rows the table's settings panel keeps, the search over names, details and the words players use, and the quick presets
// that change several settings at once. Pure, so a test reads it; the rows themselves are drawn by setting-row.tsx.
import { contrastLine, markColorWords, qualityWords, reduceMotionWords, scaleWords, speedWords, strongOutlinesWords, tableListLine, tableListWords, tableLookWords, themeWords } from "./settings-words.ts";
import type { TableSettings } from "../../ui/table-settings.ts";
import { volumeWords } from "../../ui/sound/volume.ts";
import { LANGUAGE_NAMES } from "../../ui/words/languages.ts";
import { TABLES, wordsNow, type Words } from "../../ui/words/index.ts";

export type SettingId =
  | "language"
  | "theme"
  | "scale"
  | "contrast"
  | "sphereTally"
  | "titleFace"
  | "quality"
  | "tableLook"
  | "tableBackground"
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
  | "startingResources"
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

export type CategoryId = "look" | "language" | "motion" | "sound" | "playing" | "accessibility" | "performance" | "saves" | "storage" | "online" | "community" | "updates" | "about";

// What a platform draws: the web and the desktop have a mouse (Show the full card); the phone has haptics and leaves Show the table as a list out of a web build that has no canvas; the sound effects and the
// music show only in a bundle packed with their files (src/ui/sound/sound.ts, music.ts); Saves is where the app backs up its own saves; Storage is where the app downloads its
// files, the web app (settings-platform.ts).
export type SettingsPlatform = { haptics: boolean; notices?: boolean; tableList: boolean; saves: boolean; storage: boolean; computer: boolean; sounds: boolean; music: boolean; playmats?: boolean; storageSummary?: "official" | "fan-made"; accounts?: boolean; statistics?: boolean; onlinePlay?: boolean; mouse?: boolean };

// The words that find the Saves page for its Online save group (`catWordsAccount`). They are searched only where the platform says the account server is live (`accounts`, set by screens/settings/platform.ts),
// so a player finds no trace of accounts before it is.

// The name of each setting, its detail and the words a player may type for it (what the search reads besides them), in the language of `w`: a render passes the table it reads with `useWords()`, so a
// language change reaches it (the compiler caches a call by its arguments). Code that runs at an event leaves `w` out and speaks the table of the moment.
export function settingTitles(w: Words = wordsNow()): Readonly<Record<SettingId, string>> {
  return {
    language: w.languageTitle,
    theme: w.setTitleTheme,
    scale: w.setTitleScale,
    contrast: w.setTitleContrast,
    sphereTally: w.setTitleSphereTally,
    titleFace: w.setTitleTitleFace,
    quality: w.setTitleQuality,
    tableLook: w.setTitleTableLook,
    tableBackground: w.setTitleTableBackground,
    portraitSize: w.setTitlePortraitSize,
    fullCard: w.setTitleFullCard,
    fog: w.setTitleFog,
    speed: w.setTitleSpeed,
    revealSpeed: w.setTitleRevealSpeed,
    revealWait: w.setTitleRevealWait,
    reduceMotion: w.setTitleReduceMotion,
    spotlight: w.setTitleSpotlight,
    haptics: w.setTitleHaptics,
    sounds: w.setTitleSounds,
    soundVolume: w.setTitleSoundVolume,
    music: w.setTitleMusic,
    musicVolume: w.setTitleMusicVolume,
    menuShuffle: w.setTitleMenuShuffle,
    stopOtherAudio: w.setTitleStopOtherAudio,
    guide: w.setTitleGuide,
    stops: w.setTitleStops,
    tableList: w.setTitleTableList,
    confirmTime: w.setTitleConfirmTime,
    timingTips: w.setTitleTimingTips,
    awake: w.setTitleAwake,
    casualDecks: w.setTitleCasualDecks,
    startingResources: w.setTitleStartingResources,
    always: w.setTitleAlways,
    checkUpdates: w.setTitleCheckUpdates,
    debugTools: w.setTitleDebugTools,
    feats: w.setTitleFeats,
    featsProgress: w.setTitleFeatsProgress,
    chat: w.setTitleChat,
    chatPreview: w.setTitleChatPreview,
    marks: w.setTitleMarks,
    markColor: w.setTitleMarkColor,
    peekReturn: w.setTitlePeekReturn,
    decisionSound: w.setTitleDecisionSound,
    decisionHaptic: w.setTitleDecisionHaptic,
    decisionNotify: w.setTitleDecisionNotify,
  };
}

function settingDetails(w: Words): Readonly<Record<SettingId, string>> {
  return {
    language: w.languageLine,
    theme: w.setLineTheme,
    scale: w.setLineScale,
    contrast: contrastLine(w),
    sphereTally: w.setLineSphereTally,
    titleFace: w.setLineTitleFace,
    quality: w.setLineQuality,
    tableLook: w.setLineTableLook,
    tableBackground: w.setLineTableBackground,
    portraitSize: w.setLinePortraitSize,
    fullCard: w.setLineFullCard,
    fog: w.setLineFogDark({ battery: true }),
    speed: w.setLineSpeed,
    revealSpeed: w.setLineRevealSpeed,
    revealWait: w.setLineRevealWait,
    reduceMotion: w.setLineReduceMotion,
    spotlight: w.setLineSpotlight,
    haptics: w.setLineHaptics,
    sounds: w.setLineSounds,
    soundVolume: "",
    music: w.setLineMusic({ audio: true }),
    musicVolume: "",
    menuShuffle: w.setLineMenuShuffle,
    stopOtherAudio: w.setLineStopOtherAudio,
    guide: w.setLineGuide,
    stops: w.setLineStops,
    tableList: tableListLine(w),
    confirmTime: w.setLineConfirmTime,
    timingTips: w.setLineTimingTips,
    awake: w.setLineAwake({ battery: true }),
    casualDecks: w.setLineCasualDecks,
    startingResources: w.setLineStartingResources,
    always: w.setLineAlwaysEmpty,
    checkUpdates: w.setLineCheckUpdates,
    debugTools: w.setLineDebugTools,
    feats: w.setLineFeats,
    featsProgress: w.setLineFeatsProgress,
    chat: w.setLineChat,
    chatPreview: w.setLineChatPreview,
    marks: w.setLineMarks,
    markColor: w.setLineMarkColor,
    peekReturn: w.setLinePeekReturn,
    decisionSound: w.setLineDecisionSound,
    decisionHaptic: w.setLineDecisionHaptic,
    decisionNotify: w.setLineDecisionNotify,
  };
}

function keywordsOf(w: Words): Readonly<Record<SettingId, string>> {
  return {
    language: w.wordsLanguage,
    theme: w.wordsTheme,
    scale: w.wordsScale,
    contrast: w.wordsContrast,
    sphereTally: w.wordsSphereTally,
    titleFace: w.wordsTitleFace,
    quality: w.wordsQuality,
    tableLook: w.wordsTableLook,
    tableBackground: w.wordsTableBackground,
    portraitSize: w.wordsPortraitSize,
    fullCard: w.wordsFullCard,
    fog: w.wordsFog,
    speed: w.wordsSpeed,
    revealSpeed: w.wordsRevealSpeed,
    revealWait: w.wordsRevealWait,
    reduceMotion: w.wordsReduceMotion,
    spotlight: w.wordsSpotlight,
    haptics: w.wordsHaptics,
    sounds: w.wordsSounds,
    soundVolume: w.wordsSoundVolume,
    music: w.wordsMusic,
    musicVolume: w.wordsMusicVolume,
    menuShuffle: w.wordsMenuShuffle,
    stopOtherAudio: w.wordsStopOtherAudio,
    guide: w.wordsGuide,
    stops: w.wordsStops,
    tableList: w.wordsTableList,
    confirmTime: w.wordsConfirmTime,
    timingTips: w.wordsTimingTips,
    awake: w.wordsAwake,
    casualDecks: w.wordsCasualDecks,
    startingResources: w.wordsStartingResources,
    always: w.wordsAlways,
    checkUpdates: w.wordsCheckUpdates,
    debugTools: w.wordsDebugTools,
    feats: w.wordsFeats,
    featsProgress: w.wordsFeatsProgress,
    chat: w.wordsChat,
    chatPreview: w.wordsChatPreview,
    marks: w.wordsMarks,
    markColor: w.wordsMarkColor,
    peekReturn: w.wordsPeekReturn,
    decisionSound: w.wordsDecisionSound,
    decisionHaptic: w.wordsDecisionHaptic,
    decisionNotify: w.wordsDecisionNotify,
  };
}

/** The words a player may type for each setting: the language's own and the English ones, so a search in Italian still finds a setting by what an English guide calls it. */
export function settingKeywords(w: Words = wordsNow()): Readonly<Record<SettingId, string>> {
  if (w === TABLES.en) return keywordsOf(TABLES.en);
  const own = keywordsOf(w);
  const english = keywordsOf(TABLES.en);
  const all = Object.keys(own) as SettingId[];
  return Object.fromEntries(all.map((id) => [id, `${own[id]} ${english[id]}`])) as Record<SettingId, string>;
}

/** A category as a page draws it, in the language of the table it was made from. */
export type Category = {
  id: CategoryId;
  title: string;
  // A line under the page's title that says what the whole category is for.
  note?: string;
  rows: readonly SettingId[];
  // The words a search for the category itself matches, besides its title.
  words: string;
};

/** A category's place in the list and its rows, with no words in it. */
export type CategoryDef = { id: CategoryId; rows: readonly SettingId[] };

// The categories in order. A setting is in one category, its home; Accessibility also lists the ones that help with sight, touch or motion.
export const CATEGORIES: readonly CategoryDef[] = [
  { id: "look", rows: ["theme", "scale", "titleFace", "contrast", "sphereTally", "tableLook", "portraitSize", "tableBackground", "fullCard"] },
  // Language holds the menu language; its page holds the card pictures' language beside it (src/screens/settings/language/page.tsx).
  { id: "language", rows: ["language"] },
  { id: "motion", rows: ["speed", "revealSpeed", "revealWait", "reduceMotion", "spotlight", "haptics"] },
  { id: "sound", rows: ["sounds", "soundVolume", "music", "musicVolume", "menuShuffle", "stopOtherAudio"] },
  { id: "playing", rows: ["guide", "stops", "timingTips", "confirmTime", "awake", "casualDecks", "startingResources", "always", "feats", "featsProgress"] },
  { id: "accessibility", rows: ["tableList", "scale", "contrast", "sphereTally", "reduceMotion", "confirmTime"] },
  { id: "performance", rows: ["quality", "fog"] },
  { id: "saves", rows: [] },
  { id: "storage", rows: [] },
  { id: "online", rows: ["chat", "chatPreview", "marks", "markColor", "peekReturn", "decisionSound", "decisionHaptic", "decisionNotify"] },
  { id: "community", rows: [] },
  { id: "updates", rows: ["checkUpdates"] },
  { id: "about", rows: ["debugTools"] },
];

// What each category says in a language: its title, the words a search for it matches and the line under its page's title.
function categoryWords(w: Words): Readonly<Record<CategoryId, { title: string; words: string; note?: string }>> {
  return {
    look: { title: w.catTitleLook, words: w.catWordsLook },
    language: { title: w.catTitleLanguage, words: w.catWordsLanguage },
    motion: { title: w.catTitleMotion, words: w.catWordsMotion },
    sound: { title: w.catTitleSound, words: w.catWordsSound },
    playing: { title: w.catTitlePlaying, words: w.catWordsPlaying },
    accessibility: { title: w.catTitleAccessibility, words: w.catWordsAccessibility, note: w.accessibilityNote },
    performance: { title: w.catTitlePerformance, words: w.catWordsPerformance, note: w.setLinePerformance },
    saves: { title: w.catTitleSaves, words: w.catWordsSaves },
    storage: { title: w.catTitleStorage, words: w.catWordsStorage },
    online: { title: w.catTitleOnline, words: w.catWordsOnline },
    community: { title: w.catTitleCommunity, words: w.catWordsCommunity },
    updates: { title: w.catTitleUpdates, words: w.catWordsUpdates },
    about: { title: w.catTitleAbout, words: w.catWordsAbout },
  };
}

function defOf(id: CategoryId): CategoryDef {
  const category = CATEGORIES.find((each) => each.id === id);
  if (!category) throw new Error(`No settings category ${id}`);
  return category;
}

export type PanelGroup = { id: "online" | "display" | "pace" | "help" | "sound" | "performance"; title: string; rows: readonly SettingId[] };

// The online table's rows: the panel draws them first at an online table only (panelGroupsFor), and Settings draws them on its Online play page.
export const ONLINE_ROWS: readonly SettingId[] = ["chat", "chatPreview", "marks", "markColor", "peekReturn", "decisionSound", "decisionHaptic", "decisionNotify"];
const ONLINE_GROUP: Omit<PanelGroup, "title"> = { id: "online", rows: ONLINE_ROWS };

// The rows the table's settings panel keeps, in groups with a heading each: the settings whose need a player notices during a game and whose
// result the table shows at once. The rest is one tap away in All settings; the table's own rail and Pauses panel hold the pauses.
export const PANEL_GROUPS: readonly Omit<PanelGroup, "title">[] = [
  { id: "display", rows: ["tableLook", "portraitSize", "scale", "sphereTally", "fullCard", "tableBackground"] },
  { id: "pace", rows: ["speed", "revealSpeed", "revealWait", "spotlight", "confirmTime"] },
  { id: "help", rows: ["guide", "timingTips", "always"] },
  { id: "sound", rows: ["sounds", "soundVolume", "music", "musicVolume", "haptics"] },
  { id: "performance", rows: ["quality", "fog"] },
];

/**
 * The panel's rows whose name says what they do: there they draw no line under the name, which keeps the panel short on a phone held sideways. The Settings pages still say every line.
 * After each reveal, Confirming choices, Keyword help, Moving background and Automatic Responses keep theirs: the name alone does not say what changes.
 */
export const PANEL_BARE_ROWS: readonly SettingId[] = ["speed", "revealSpeed", "spotlight", "sounds", "music", "haptics", "guide", "scale", "quality", "tableLook", "portraitSize", "tableBackground"];

// The sound group's heading names what the platform draws under it: the sounds, the vibration (a phone's), or both.
function soundTitle(rows: readonly SettingId[], w: Words): string {
  const feedback = rows.includes("haptics");
  if (!feedback) return w.panelSound;
  return rows.length > 1 ? w.panelSoundAndFeedback : w.panelFeedback;
}
export const PANEL_ROWS: readonly SettingId[] = PANEL_GROUPS.flatMap((group) => group.rows);

function panelTitle(id: PanelGroup["id"], w: Words): string {
  if (id === "online") return w.panelOnline;
  if (id === "pace") return w.panelPace;
  if (id === "help") return w.panelHelp;
  if (id === "performance") return w.panelPerformance;
  return id === "display" ? w.panelDisplay : w.panelSoundAndFeedback;
}

/** A category with its words, in the language of `w`. */
export function categoryOf(id: CategoryId, w: Words = wordsNow()): Category {
  const def = defOf(id);
  const said = categoryWords(w)[id];
  return { ...def, ...said };
}

/** The first category that lists a setting: where the search says it lives. */
export function homeOf(id: SettingId): CategoryId {
  return (CATEGORIES.find((each) => each.rows.includes(id)) ?? defOf("about")).id;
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
  // A bundle packed with no playmat has nothing to choose (src/ui/playmats/bundled.ts).
  if (id === "tableBackground") return platform.playmats === true;
  // Only a phone can stop another app's audio, and only an app that plays something has a reason to.
  if (id === "stopOtherAudio") return !platform.computer && (platform.sounds || platform.music);
  return true;
}

/** Whether a row is drawn with the player's settings: Portrait size only while Cards in play is Portraits (it does nothing in the Cards look). The page and the panel skip a row that is not. */
export function drawnFor(id: SettingId, settings: TableSettings): boolean {
  return id !== "portraitSize" || settings.tableLook === "avatars";
}

/** The categories the platform shows: Saves only where the app backs up its own saves, Storage only where it downloads its files, Sound only in a bundle with sounds or music, Online play only where online play is live (`onlinePlay`), Community only once the stats server is live (`statistics`, screens/settings/platform.ts). */
export function categoriesFor(platform: SettingsPlatform, w: Words = wordsNow()): readonly Category[] {
  return CATEGORIES.filter((each) => (each.id !== "saves" || platform.saves) && (each.id !== "storage" || platform.storage) && (each.id !== "sound" || platform.sounds || platform.music) && (each.id !== "online" || platform.onlinePlay === true) && (each.id !== "community" || platform.statistics === true)).map((each) => categoryOf(each.id, w));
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
export function panelGroupsFor(platform: SettingsPlatform, hasAlways: boolean, online = false, w: Words = wordsNow(), draws: (rows: readonly SettingId[], platform: SettingsPlatform) => SettingId[] = rowsFor): PanelGroup[] {
  return (online ? [ONLINE_GROUP, ...PANEL_GROUPS] : PANEL_GROUPS).map((group) => {
    const rows = draws(group.rows, platform).filter((id) => id !== "always" || hasAlways);
    return { ...group, rows, title: group.id === "sound" ? soundTitle(rows, w) : panelTitle(group.id, w) };
  }).filter((group) => group.rows.length > 0);
}

/**
 * The line under a category's name in the list: what it is set to now. Updates' line is the screen's (it reads the version). A render passes the table it reads (`w`), so a language change reaches the line.
 */
export function categorySummary(id: CategoryId, settings: TableSettings, platform: SettingsPlatform, w: Words = wordsNow()): string {
  switch (id) {
    case "look":
      return w.summaryLook({ theme: themeWords(w)[settings.theme], scale: scaleWords(w)[settings.uiScale], carved: settings.titleFace === "carved", tableLook: tableLookWords(w)[settings.tableLook] });
    case "language":
      // The menus' language; the screen adds the language the cards show their pictures in (src/screens/settings/language-summary.ts).
      return w.summaryLanguage({ menus: LANGUAGE_NAMES[settings.language], pictures: null });
    case "motion": {
      // The reveals' own speed only when it is not the Animation speed, and whether they wait for a tap.
      const speeds = speedWords(w);
      const parts = [w.summarySpeed({ speed: speeds[settings.animationSpeed] })];
      if (settings.revealSpeed !== settings.animationSpeed) parts.push(w.summaryReveals({ speed: speeds[settings.revealSpeed] }));
      if (settings.revealWait === "tap") parts.push(w.summaryRevealsWait);
      parts.push(w.summaryReplays({ on: settings.spotlight }));
      if (platform.haptics) parts.push(w.summaryVibration({ on: settings.haptics }));
      return parts.join(" · ");
    }
    case "sound": {
      const parts: string[] = [];
      if (platform.sounds) parts.push(settings.sounds ? w.summaryEffects({ volume: volumeWords(settings.soundVolume) }) : w.summaryEffectsOff);
      if (platform.music) parts.push(settings.music ? w.summaryMusic({ volume: volumeWords(settings.musicVolume) }) : w.summaryMusicOff);
      return parts.join(" · ");
    }
    case "playing":
      return w.summaryPlaying({ hints: settings.guide, pauses: settings.stopsOn, keywordHelp: settings.timingTips });
    case "accessibility": {
      const parts = platform.tableList ? [w.summaryList({ mode: tableListWords(w)[settings.tableAsList] })] : [w.summaryReduceMotion({ mode: reduceMotionWords(w)[settings.reduceMotion] })];
      parts.push(w.summaryOutlines({ mode: strongOutlinesWords(w)[settings.highContrast] }));
      return parts.join(" · ");
    }
    case "performance":
      return w.summaryPerformance({ quality: qualityWords(w)[settings.cardQuality], background: settings.fogDrift });
    case "saves":
      return w.summarySaves;
    case "storage":
      return platform.storageSummary === undefined ? w.summaryStorage : platform.storageSummary === "official" ? w.officialTitle : w.fanMadeTitle;
    case "online":
      return w.summaryOnline({ chat: !settings.chatOff, marks: settings.marksShown ? markColorWords(w)[settings.markColor] : null });
    case "community":
      return w.summaryCommunity;
    case "updates":
      return w.summaryUpdates;
    case "about":
      return w.summaryAbout;
  }
}

export type SearchHit = { kind: "setting"; id: SettingId; home: CategoryId } | { kind: "category"; id: CategoryId };

const words = (text: string): string[] => text.toLowerCase().split(/\s+/).filter(Boolean);

/**
 * The settings and categories a query finds. Every word of the query must appear in a setting's name, detail, search words or home
 * category's name; a setting whose name holds the query comes first, then the rest in category order. A category is found by its own
 * name or words, after the settings. An empty query finds nothing. The names, details and words are the language's (`w`) and the English ones, so a
 * player who set Italian finds a setting by its Italian title and by the English name a guide gives it.
 */
export function searchSettings(query: string, platform: SettingsPlatform, w: Words = wordsNow()): SearchHit[] {
  const asked = words(query);
  if (asked.length === 0) return [];
  const matches = (text: string) => {
    const lower = text.toLowerCase();
    return asked.every((word) => lower.includes(word));
  };
  const titles = settingTitles(w);
  const details = settingDetails(w);
  const keywords = settingKeywords(w);
  // The English names are searched too, whatever the language, as the English keywords are.
  const english = w === TABLES.en ? null : { titles: settingTitles(TABLES.en), categories: categoryWords(TABLES.en) };
  const seen = new Set<SettingId>();
  const named: SearchHit[] = [];
  const described: SearchHit[] = [];
  for (const category of categoriesFor(platform, w)) {
    for (const id of rowsFor(category.rows, platform)) {
      if (seen.has(id)) continue;
      seen.add(id);
      const home = homeOf(id);
      const title = titles[id];
      const more = english ? ` ${english.titles[id]} ${english.categories[home].title}` : "";
      if (matches(title)) named.push({ kind: "setting", id, home });
      else if (matches(`${title} ${details[id]} ${keywords[id]} ${categoryOf(home, w).title}${more}`)) described.push({ kind: "setting", id, home });
    }
  }
  const categories: SearchHit[] = categoriesFor(platform, w)
    .filter((category) => {
      const more = english ? ` ${english.categories[category.id].title} ${english.categories[category.id].words}` : "";
      return matches(`${category.title} ${category.words}${more}${category.id === "saves" && platform.accounts === true ? ` ${w.catWordsAccount} ${TABLES.en.catWordsAccount}` : ""}`);
    })
    .map((category) => ({ kind: "category", id: category.id }));
  return [...named, ...described, ...categories];
}

export type QuickSetup = { id: "read" | "calm" | "light"; title: string; line: string; change: Partial<TableSettings> };

/**
 * The quick presets: each changes several settings at once, and every setting stays its own after. A computer has no battery, so its
 * third preset eases a slow computer and leaves Keep screen on alone.
 */
export function quickSetups(platform: SettingsPlatform, w: Words = wordsNow()): readonly QuickSetup[] {
  const light: QuickSetup = platform.computer
    ? { id: "light", title: w.presetSmootherTitle, line: w.presetSmootherLine, change: { cardQuality: "low", fogDrift: false } }
    : { id: "light", title: w.presetBatteryTitle, line: w.presetBatteryLine, change: { cardQuality: "low", fogDrift: false, keepAwake: false } };
  return [
    { id: "read", title: w.presetReadTitle, line: w.presetReadLine, change: { uiScale: "large", titleFace: "plain", highContrast: "always" } },
    { id: "calm", title: w.presetCalmTitle, line: w.presetCalmLine, change: { reduceMotion: "always", spotlight: false, confirmTime: "long" } },
    light,
  ];
}

/** Whether every setting a quick preset changes already has its value. */
export function setupInUse(settings: TableSettings, setup: QuickSetup): boolean {
  return Object.entries(setup.change).every(([key, value]) => settings[key as keyof TableSettings] === value);
}
