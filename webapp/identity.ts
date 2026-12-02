// The web app's permanent origin. It holds every player's saves (OPFS and the caches belong to it), so it never changes after players use it (docs/agents/release-standards.md, Tags and
// releases). It is the `production` environment of wrangler.toml, the address the release notes give and the one the release job checks after a deploy; webapp/identity.test.ts pins them.
// No import: the release plan runs with no dependencies installed.
export const WEBAPP_ORIGIN = "https://ringsplayer.app";
