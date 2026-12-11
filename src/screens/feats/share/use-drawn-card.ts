// The card of a share sheet, drawn after the sheet opens and never in a render (docs/architecture.md, Earned feats): one draw for each size, look and rows choice, kept while the sheet is shown so a choice
// the player goes back to is not drawn twice (draw-cache.ts), and released when the sheet is hidden or closed. The sheet stays usable while a draw runs.
import { useEffect, useEffectEvent, useState } from "react";

import type { Look, ShareCard, SizeName } from "../../../campaign/feats/share/layout.ts";
import { drawToFile } from "./card-file";
import { createDrawCache } from "./draw-cache";
import type { PictureFile } from "./picture-file";
import { drawKey, failureWords } from "./share-words";

// `reason` is the failed draw's own message, shown small under the box's words so a player can report it: a draw that fails on one platform only cannot be seen from another.
export type Drawn = { status: "drawing" } | { status: "ready"; file: PictureFile } | { status: "error"; reason: string };

const DRAWING: Drawn = { status: "drawing" };
const NOTHING = { key: "", drawn: DRAWING };

export function useDrawnCard(fields: ShareCard, look: Look, size: SizeName): Drawn {
  const key = drawKey(fields, look, size);
  const [result, setResult] = useState<{ key: string; drawn: Drawn }>(NOTHING);
  // At most four sizes and looks, each with or without the game's rows.
  const [cache] = useState(createDrawCache);
  const start = useEffectEvent(() => cache.get(key, () => drawToFile(fields, look, size)));
  useEffect(() => {
    const gate = new AbortController();
    start().then(
      (file) => {
        if (!gate.signal.aborted) setResult({ key, drawn: { status: "ready", file } });
      },
      (error: unknown) => {
        cache.forget(key);
        console.warn("The share card could not be drawn", error);
        if (!gate.signal.aborted) setResult({ key, drawn: { status: "error", reason: failureWords(error) } });
      },
    );
    return () => {
      gate.abort();
    };
  }, [key, cache]);
  // Hidden or closed: every file goes, and the card on show is no longer one. A sheet shown again draws again.
  useEffect(() => {
    return () => {
      cache.releaseAll();
      setResult(NOTHING);
    };
  }, [cache]);
  return result.key === key ? result.drawn : DRAWING;
}
