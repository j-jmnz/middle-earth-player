import type { Href } from "expo-router";

type TabRouter = { dismissTo(href: Href): void };

// Leaves a finished game or a room for a tab (the Scenarios list): back down to the tabs under it, on that tab. A replace put a
// second set of tabs on the root stack above the first, and the screens under it stayed: on Android the standalone defeat
// screen showed again over the next campaign game's Defeat screen (issue #646). With no tabs below (a cold start), dismissTo
// replaces, as before.
export function leaveToTab(router: TabRouter, href: Href): void {
  router.dismissTo(href);
}
