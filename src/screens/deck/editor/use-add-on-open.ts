// The deck editor's `add` parameter (docs/design-system.md, Progression): it names the packs a step opens (`packsParam`, src/screens/pool/filter.ts), and the editor then opens on Add cards, on those packs where the pool is its own screen.
// A progression's result opens the editor this way (Add new cards). Once, also when the screen is shown again.
import { useRouter } from "expo-router";
import { useEffect, useRef } from "react";

import { getDeckDraft, setDraftTarget } from "../draft";

/** `id` is the deck the route names, `pack` the packs to add from (null for an ordinary open). Expanded, the pool is beside the deck already, and the editor starts its `adding` state on. */
export function useAddOnOpen(id: string | null | undefined, pack: string | null | undefined, expanded: boolean): void {
  const router = useRouter();
  const opened = useRef(false);
  useEffect(() => {
    if (!pack || opened.current || !id || getDeckDraft().id !== id) return;
    opened.current = true;
    setDraftTarget("deck");
    if (!expanded) router.push({ pathname: "/pool", params: { adding: "1", pack } });
  }, [pack, id, expanded, router]);
}
