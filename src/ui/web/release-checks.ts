// Whether this build offers the release check (docs/architecture.md, Update check): every build but the web app's (EXPO_PUBLIC_WEBAPP=1, inlined at build time). The web app is a
// site that updates itself, so it asks GitHub for no release, offers no installer and draws neither Check for new versions nor Check now. A later update ribbon for a new web app
// version does not depend on this. Web only: the phone's files never read it (src/ui/update/offer.canvaskit.ts, src/play/chrome/*.canvaskit.ts*).
export function releaseChecksOffered(): boolean {
  return process.env.EXPO_PUBLIC_WEBAPP !== "1";
}
