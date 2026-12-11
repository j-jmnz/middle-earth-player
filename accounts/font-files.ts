// The font files as bytes (wrangler.toml, `rules`; the module types are in discord/assets.d.ts). Only fonts.ts imports this file, and only when a font is asked for.
import barlow400 from "../assets/fonts/BarlowSemiCondensed-Regular.ttf";
import barlow700 from "../assets/fonts/BarlowSemiCondensed-Bold.ttf";
import marcellus from "../assets/fonts/MarcellusSC-Regular.ttf";
import type { FontName } from "./fonts.ts";

export const FONT_FILES: Record<FontName, ArrayBuffer> = { "marcellus-sc.ttf": marcellus, "barlow-400.ttf": barlow400, "barlow-700.ttf": barlow700 };
