import type { Href } from "expo-router";

type TabRouter = { dismissTo(href: Href): void };

// Leaves a screen of the root stack for a tab (Scenarios after a finished game, Campaigns, Decks): back down to the tabs
// under it, on that tab. A replace, push or navigate with a tab's route from a root-stack screen adds a second set of tabs
// above the first, and the screens under it stay: on Android an earlier standalone Defeat screen showed again over a
// campaign game's Defeat screen (issue #646). With no tabs below (a cold start), dismissTo replaces the screen.
export function leaveToTab(router: TabRouter, href: Href): void {
  router.dismissTo(href);
}
