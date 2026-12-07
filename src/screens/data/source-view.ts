import type { Source } from "./campaign-data";
import { sessionSetting } from "./session-setting";

// The Official / Fan-made control of each tab that has one (docs/brief.md, Fan-made content), kept while the app is open: a relaunch starts on Official.
export const scenariosSource = sessionSetting<Source>("Official");
export const campaignsSource = sessionSetting<Source>("Official");
export const collectionSource = sessionSetting<Source>("Official");
