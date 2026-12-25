/// <reference types="expo/types/metro-require" />
// The sound files the phone's bundle carries: every `<slot>.m4a` that `pnpm assets sounds` packed into assets/sounds, and every
// `<loop>.m4a` that `pnpm assets music` packed into assets/music (both gitignored; each folder stays, with a .gitkeep, so the context
// always resolves). Metro turns each `require.context` into a map of the files there when it bundles, and a bundle packed without them
// finds none, so the app plays nothing. The tests read the empty bundled.ts, and so do the web and the desktop unless they have a `.canvaskit`
// variant of their own (metro.config.js).
import { bundledFiles } from "../bundled-files.ts";
import { isMusicLoop, type MusicLoop } from "./music-map.ts";
import { isSoundSlot, type SoundSlot } from "./slots.ts";

const metro = typeof require !== "undefined" && typeof require.context === "function";

export const bundledSounds: Partial<Record<SoundSlot, number>> = metro ? bundledFiles(require.context("../../../assets/sounds", false, /\.m4a$/), ".m4a", isSoundSlot) : {};
export const bundledMusic: Partial<Record<MusicLoop, number>> = metro ? bundledFiles(require.context("../../../assets/music", false, /\.m4a$/), ".m4a", isMusicLoop) : {};
