// Whether an invite link opens the invite page before the waiting room (docs/plans/online-multiplayer.md, 9, Invite link; docs/architecture.md, Online session, The screens). Only a phone's browser sees it: the web app's build, a finger as the
// main pointer, the compact width, and no sign-in return (`?claim=` is the browser coming back from a provider, which belongs in the waiting room). The app (Android, iOS, desktop) and a desktop browser go to the waiting room. Pure.

export type InviteGateInput = {
  /** The web app's build (`webAppBuild`). */
  webApp: boolean;
  /** The main pointer is a finger (`fingerIsMain`). */
  finger: boolean;
  /** The window is the phone's compact class. */
  compact: boolean;
  /** The address carries a sign-in claim. */
  claimed: boolean;
};

export function showsInvitePage({ webApp, finger, compact, claimed }: InviteGateInput): boolean {
  return webApp && finger && compact && !claimed;
}
