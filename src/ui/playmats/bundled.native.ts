/// <reference types="expo/types/metro-require" />
// The playmats the bundle carries: every `<mat>-<tone>.webp` that `pnpm assets playmats` packed into assets/playmats (gitignored; the folder stays, with a .gitkeep, so
// the context always resolves). A bundle packed without them finds none, and Settings then leaves the row out.
import { isMatFile, type MatFiles } from "./playmats.ts";

function packed(): MatFiles {
  if (typeof require === "undefined" || typeof require.context !== "function") return {};
  const context = require.context("../../../assets/playmats", false, /\.webp$/);
  const files: MatFiles = {};
  for (const key of context.keys()) {
    const name = key.replace(/^\.\//, "").replace(/\.webp$/, "");
    if (isMatFile(name)) files[name] = context(key) as number;
  }
  return files;
}

export const bundledPlaymats: MatFiles = packed();
