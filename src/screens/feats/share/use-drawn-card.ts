// The card of a share sheet, drawn after the sheet opens and never in a render (docs/architecture.md, Earned feats): one draw for each size, look and rows choice, kept while the sheet is shown so a choice
// the player goes back to is not drawn twice (draw-cache.ts), and released when the sheet is hidden or closed. The sheet stays usable while a draw runs.
import { useEffect, useEffectEvent, useState } from "react";

import type { ShareFields } from "../../../campaign/feats/share/fields.ts";
import type { Look, SizeName } from "../../../campaign/feats/share/layout.ts";
import { drawToFile } from "./card-file";
import { createDrawCache } from "./draw-cache";
import type { PictureFile } from "./picture-file";
import { drawKey } from "./share-words";

export type Drawn = { status: "drawing" } | { status: "ready"; file: PictureFile } | { status: "error" };

const DRAWING: Drawn = { status: "drawing" };
const NOTHING = { key: "", drawn: DRAWING };

export function useDrawnCard(fields: ShareFields, look: Look, size: SizeName): Drawn {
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
      () => {
        cache.forget(key);
        if (!gate.signal.aborted) setResult({ key, drawn: { status: "error" } });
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
