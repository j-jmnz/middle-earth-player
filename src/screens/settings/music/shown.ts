// Whether the app has the Sound page's lists: only where its bundle carries the music.
import { categoriesFor } from "../../../play/chrome/settings-catalog";
import { SCREEN_PLATFORM } from "../platform";

export const MUSIC_SHOWN = SCREEN_PLATFORM.music && categoriesFor(SCREEN_PLATFORM).some((each) => each.id === "sound");
