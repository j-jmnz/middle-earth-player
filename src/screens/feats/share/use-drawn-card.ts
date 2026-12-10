// The card of a share sheet, drawn after the sheet opens and never in a render (docs/architecture.md, Earned feats): one draw for each size, look and rows choice, kept while the sheet is shown so a choice the player
// goes back to is not drawn twice, and released (the files removed, the object URLs revoked) when the sheet is hidden or closed. The sheet stays usable while a draw runs.
import { useEffect, useEffectEvent, useRef, useState } from "react";

import type { ShareFields } from "../../../campaign/feats/share/fields.ts";
import type { Look, SizeName } from "../../../campaign/feats/share/layout.ts";
import { drawToFile, release } from "./card-file";
import type { PictureFile } from "./picture-file";
import { drawKey } from "./share-words";

export type Drawn = { status: "drawing" } | { status: "ready"; file: PictureFile } | { status: "error" };

const DRAWING: Drawn = { status: "drawing" };

export function useDrawnCard(fields: ShareFields, look: Look, size: SizeName): Drawn {
  const key = drawKey(fields, look, size);
  const [result, setResult] = useState<{ key: string; drawn: Drawn }>({ key: "", drawn: DRAWING });
  // At most four sizes and looks, each with or without the game's rows.
  const kept = useRef(new Map<string, Promise<PictureFile>>());
  const start = useEffectEvent(() => {
    const cached = kept.current.get(key);
    const pending = cached ?? drawToFile(fields, look, size);
    kept.current.set(key, pending);
    return pending;
  });
  useEffect(() => {
    const gate = new AbortController();
    start().then(
      (file) => {
        if (!gate.signal.aborted) setResult({ key, drawn: { status: "ready", file } });
      },
      () => {
        kept.current.delete(key);
        if (!gate.signal.aborted) setResult({ key, drawn: { status: "error" } });
      },
    );
    return () => {
      gate.abort();
    };
  }, [key]);
  // Hidden or closed: every file goes. A sheet shown again draws again.
  useEffect(() => {
    const map = kept.current;
    return () => {
      for (const pending of map.values()) release(pending);
      map.clear();
    };
  }, []);
  return result.key === key ? result.drawn : DRAWING;
}
