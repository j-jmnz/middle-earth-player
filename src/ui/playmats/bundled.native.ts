/// <reference types="expo/types/metro-require" />
// The playmats the bundle carries: every `<mat>-<tone>.webp` that `pnpm assets playmats` packed into assets/playmats (gitignored; the folder stays, with a .gitkeep, so
// the context always resolves). A bundle packed without them finds none, and Settings then leaves the row out.
import { bundledFiles } from "../bundled-files.ts";
import { isMatFile, type MatFiles } from "./playmats.ts";

const metro = typeof require !== "undefined" && typeof require.context === "function";

export const bundledPlaymats: MatFiles = metro ? bundledFiles(require.context("../../../assets/playmats", false, /\.webp$/), ".webp", isMatFile) : {};
