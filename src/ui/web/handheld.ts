// Which handheld PC the desktop app runs on, as the shell says it (desktop/handheld.ts): "steam" (a Steam Deck, or a handheld with SteamOS or Bazzite), "windows", or "none". A browser cannot know, so the
// web app is always "none", and so is a shell from before the member.
import { desktopApi } from "./desktop-api";

export type Handheld = "steam" | "windows" | "none";

export function handheld(): Handheld {
  const ask = desktopApi()?.["handheld"];
  const said: unknown = typeof ask === "function" ? ask() : "none";
  return said === "steam" || said === "windows" ? said : "none";
}
