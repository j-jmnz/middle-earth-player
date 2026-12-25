// The playmat under the table (docs/design-system.md, Backdrops, Playmats): which picture the table's scene lays in place of the theme's own, and the scene around it. The picture was
// graded to its tone when it was packed (scripts/build/pack-playmats.ts), so nothing here dims it.
import { useStore } from "zustand";

import { bundledPlaymats } from "../../ui/playmats/bundled";
import { matAsset, matToneOf } from "../../ui/playmats/playmats";
import { tableSettings } from "../../ui/table-settings";
import { useTheme, type ThemeName } from "../../ui/theme";
import { matScenes, scenesByTheme, type Scene, type SceneName } from "./backdrop-scenes";

/** The scene a screen draws in the theme, with the asset module of the playmat over its ground (null off the table, for the theme's own background and for a mat this bundle does not carry). */
export function useScene(name: SceneName): { scene: Scene; mat: number | null } {
  const theme: ThemeName = useTheme();
  const mat = useStore(tableSettings, (state) => (name === "table" ? matAsset(bundledPlaymats, state.settings.tableBackground, matToneOf[theme]) : null));
  return { scene: mat === null ? scenesByTheme[theme][name] : matScenes[theme], mat };
}
