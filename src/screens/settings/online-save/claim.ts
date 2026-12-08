// The claim the browser handed back is taken once and leaves the address (docs/plans/accounts.md, section 4), so a reload or Back never claims twice. On the web the page's history entry is
// replaced by the same page without the claim (a param change leaves the claim in the router's state and so in the web address); on the phone the router's param is removed. The replace
// mounts the page again, so `lastTaken` outlives the page's instances: a claim is taken once, even when a stale parameter is read again.
import { claimFromAddress } from "../../account/claim";

/** The claim a route's `claim` parameter holds, or null: one value, in the form the server hands out. Anything else is no claim. */
export function claimParam(value: string | string[] | undefined): string | null {
  return typeof value === "string" ? claimFromAddress(`?claim=${encodeURIComponent(value)}`) : null;
}

let lastTaken: string | null = null;

/** The claim to take now, or null: it is not the one this app took last. Taking it records it. */
export function takeOnce(claim: string | null): string | null {
  if (claim === null || claim === lastTaken) return null;
  lastTaken = claim;
  return claim;
}

/** Forgets what was taken, for a test. */
export function resetTaken(): void {
  lastTaken = null;
}

export type ClaimRemover = { web: boolean; replacePage: () => void; setParams: () => void };

/** Removes the claim from where the page read it. */
export function removeClaim(remover: ClaimRemover): void {
  if (remover.web) remover.replacePage();
  else remover.setParams();
}
