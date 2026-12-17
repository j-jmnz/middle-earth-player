// The address an invite link opens (docs/architecture.md, Online session, The screens): the web app's origin. The web app's own build names the origin it runs on; every other build names the site the web app is served from.
import { webAppBuild } from "../nav/webapp";

/** The site the web app is served from (`webapp/wrangler.toml`). */
export const WEB_APP_ORIGIN = "https://ringsplayer.app";

export function inviteOrigin(): string {
  const origin = (globalThis as { location?: { origin?: string } }).location?.origin;
  return webAppBuild() && typeof origin === "string" && origin.startsWith("http") ? origin : WEB_APP_ORIGIN;
}
