import { Linking } from "react-native";

import { FAN_MADE_PUBLISHERS, type PublisherId } from "../../catalog/publishers";
import { LATEST_RELEASE_PAGE, RELEASES_PAGE, releasePageUrl } from "../../ui/update/offer";

// The pages Settings, About opens in the browser: the project's GitHub, and a fan-made publisher's site and support page (src/catalog/publishers.ts).
// The privacy policy (PRIVACY.md), which Settings, About links.
export const PRIVACY_POLICY_URL = "https://github.com/j-jmnz/middle-earth-player/blob/main/PRIVACY.md";
// The README's Support section: how to support the app's development.
export const SUPPORT_URL = "https://github.com/j-jmnz/middle-earth-player#support";

// With no browser or no network a tap does nothing; both pages are online only.
export const open = (url: string) => () => {
  Linking.openURL(url).catch(() => undefined);
};

/** Opens the privacy policy in the browser. */
export const openPrivacyPolicy: () => void = open(PRIVACY_POLICY_URL);
/** Opens the README's Support section in the browser. */
export const openSupport: () => void = open(SUPPORT_URL);
/** Opens a release's page in the browser: the update ribbon's, the table menu's and Settings' Download (src/ui/update/offer.ts, releasePageUrl). */
export function openReleasePage(version: string): void {
  open(releasePageUrl(version))();
}
/** Opens the newest release's page: the update sheet's Open the release page, for a build that cannot update itself. */
export const openLatestRelease: () => void = open(LATEST_RELEASE_PAGE);
/** Opens the page that lists every release: the News screen's Older versions. */
export const openReleases: () => void = open(RELEASES_PAGE);
/** Opens a fan-made publisher's website in the browser (the About credits). */
export function openPublisherSite(id: PublisherId): void {
  open(FAN_MADE_PUBLISHERS[id].site)();
}
/** Opens a fan-made publisher's support page in the browser (the About credits). */
export function openPublisherSupport(id: PublisherId): void {
  open(FAN_MADE_PUBLISHERS[id].supportUrl)();
}
