// Every setting of the app by id, with its name, its detail and the words a player may type for it (settings-catalog.ts says where each one stands; the rows are drawn by setting-row.tsx). Pure.
import { contrastLine, tableListLine } from "../settings-words.ts";
import { TABLES, wordsNow, type Words } from "../../../ui/words/index.ts";

export type SettingId =
  | "language"
  | "theme"
  | "scale"
  | "orientation"
  | "contrast"
  | "sphereTally"
  | "bothPlayers"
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
  | "musicSource"
  | "playlist"
  | "playlistOrder"
  | "scenarioMusic"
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

// The name of each setting, its detail and the words a player may type for it (what the search reads besides them), in the language of `w`: a render passes the table it reads with `useWords()`, so a
// language change reaches it (the compiler caches a call by its arguments). Code that runs at an event leaves `w` out and speaks the table of the moment.
export function settingTitles(w: Words = wordsNow()): Readonly<Record<SettingId, string>> {
  return {
    language: w.languageTitle,
    theme: w.setTitleTheme,
    scale: w.setTitleScale,
    orientation: w.setTitleOrientation,
    contrast: w.setTitleContrast,
    sphereTally: w.setTitleSphereTally,
    bothPlayers: w.setTitleBothPlayers,
    titleFace: w.setTitleTitleFace,
    quality: w.setTitleQuality,
    tableLook: w.setTitleTableLook,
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
    musicSource: w.setTitleMusicSource,
    playlist: w.musicSourcePlaylist,
    playlistOrder: w.setTitlePlaylistOrder,
    scenarioMusic: w.setTitleScenarioMusic,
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

// What a row says under its name, for the search; empty for a row whose name says it all.
export function settingDetails(w: Words): Readonly<Record<SettingId, string>> {
  return {
    language: w.languageLine,
    theme: w.setLineTheme,
    scale: "",
    orientation: w.setLineOrientation,
    contrast: contrastLine(w),
    sphereTally: w.setLineSphereTally,
    bothPlayers: w.setLineBothPlayers,
    titleFace: w.setLineTitleFace,
    quality: w.setLineQuality,
    tableLook: w.setLineTableLook,
    portraitSize: w.setLinePortraitSize,
    fullCard: w.setLineFullCard,
    fog: w.setLineFogDark({ battery: true }),
    speed: w.setLineSpeed,
    revealSpeed: w.setLineRevealReduced,
    revealWait: w.setLineRevealWait,
    reduceMotion: w.setLineReduceMotion,
    spotlight: w.setLineSpotlight,
    haptics: w.setLineHaptics,
    sounds: w.setLineSounds,
    soundVolume: "",
    music: w.setLineMusic({ audio: true }),
    musicVolume: "",
    musicSource: `${w.musicSourceScore} ${w.musicSourcePlaylist}`,
    playlist: "",
    playlistOrder: "",
    scenarioMusic: "",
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
    markColor: "",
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
    orientation: w.wordsOrientation,
    contrast: w.wordsContrast,
    sphereTally: w.wordsSphereTally,
    bothPlayers: w.wordsBothPlayers,
    titleFace: w.wordsTitleFace,
    quality: w.wordsQuality,
    tableLook: w.wordsTableLook,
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
    musicSource: w.wordsMusicSource,
    playlist: w.wordsPlaylist,
    playlistOrder: w.wordsPlaylistOrder,
    scenarioMusic: w.wordsScenarioMusic,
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
