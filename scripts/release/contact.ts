// The contact address warning of a release (docs/online-chat-duties.md, What the owner must do; docs/releasing.md, Room server): while online play is switched on, a release should carry
// the owner's real address, since the ban sentence and the report confirmation show it. The plan warns while the placeholder stands and stops nothing (user decision, 2026-12-16).

/** The placeholder `src/screens/account/contact.ts` holds until the owner writes the real address. */
export const PLACEHOLDER_ADDRESS = "contact@example.invalid";

/** The address `src/screens/account/contact.ts` exports, or null when its source holds no plain string constant. */
export function addressIn(contactSource: string): string | null {
  return /^export const CONTACT_ADDRESS = "([^"]*)";$/m.exec(contactSource)?.[1] ?? null;
}

/** Whether `src/screens/account/host.ts` switches online play on. */
export const onlineLiveIn = (hostSource: string): boolean => /^export const ONLINE_PLAY_LIVE = true;$/m.test(hostSource);

/** What the plan warns about: online play is on and the contact address is the placeholder (or not a plain constant, or not an address). Null when nothing does. */
export function contactProblem(hostSource: string, contactSource: string): string | null {
  if (!onlineLiveIn(hostSource)) return null;
  const address = addressIn(contactSource);
  if (address !== null && address !== PLACEHOLDER_ADDRESS && /^[^\s@]+@[^\s@]+\.[^\s@.]+$/.test(address) && !address.endsWith(".invalid")) return null;
  return "CONTACT_ADDRESS in src/screens/account/contact.ts is still the placeholder while ONLINE_PLAY_LIVE is true: write the real address there (docs/online-chat-duties.md, What the owner must do)";
}
