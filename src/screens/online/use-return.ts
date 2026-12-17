// The claim a sign-in's browser hands back in the address of an online place (docs/architecture.md, Online session, The sign-in's return): taken once, removed from the address, and given to `run`. A reload or Back never
// claims twice (`takeOnce`). The same rules as the Saves page's (account/address-claim.ts).
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useEffectEvent } from "react";
import { Platform } from "react-native";

import { claimParam, removeClaim, takeOnce } from "../account/address-claim";

/** Runs `run` with the claim of the page's address, once, and takes the claim out of the address. `replacePage` is the page's own route without the claim; it is used on the web. */
export function useClaimReturn(run: (claim: string) => void, replacePage: () => void): void {
  const params = useLocalSearchParams<{ claim?: string | string[] }>();
  const router = useRouter();
  const claim = claimParam(params.claim);
  const start = useEffectEvent(run);
  const drop = useEffectEvent(() => removeClaim({ web: Platform.OS === "web", replacePage, setParams: () => router.setParams({ claim: undefined }) }));
  useEffect(() => {
    const taken = takeOnce(claim);
    if (taken === null) return;
    drop();
    start(taken);
  }, [claim]);
}
