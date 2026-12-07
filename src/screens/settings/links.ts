import { Linking } from "react-native";

import { FAN_MADE_PUBLISHERS, type PublisherId } from "../../catalog/publishers";
import { releasePageUrl } from "../../ui/update/offer";

// The pages Settings, About opens in the browser: the project's GitHub, and a fan-made publisher's site and support page (src/catalog/publishers.ts).
// The privacy policy (PRIVACY.md, linked from App Store Connect as well: docs/releasing.md, TestFlight (optional)).
// Guideline 5.1.1 of Apple's App Review asks for the link inside the app as well as in the store metadata.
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
/** Opens a fan-made publisher's website in the browser (the About credits). */
export function openPublisherSite(id: PublisherId): void {
  open(FAN_MADE_PUBLISHERS[id].site)();
}
/** Opens a fan-made publisher's support page in the browser (the About credits). */
export function openPublisherSupport(id: PublisherId): void {
  open(FAN_MADE_PUBLISHERS[id].supportUrl)();
}
