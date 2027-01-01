// How the table shows a card large, by its code and picture key (view.tsx; src/play/canvas/picture-key.ts): side B where the key is not the code. Pure, so a test reads it in Node.
import type { PictureSource } from "../../play/canvas/table-canvas-types";
import { standInText } from "../../play/cards/dungeon-preview";
import { sideText } from "../../play/cards/ledger";
import { notApplied } from "../../play/cards/not-applied";
import type { Words } from "../../ui/words";
import type { OpenedTable } from "./view";

export function describeCard<P extends PictureSource | null>(
  { session, name, picture, lost, w }: { session: { world: Pick<OpenedTable["world"], "cards">; facts: OpenedTable["facts"] }; name: string; picture: P; lost: boolean; w: Words },
  code: string,
  key: string,
) {
  return {
    name,
    ...(key === code ? {} : { side: "B" as const }),
    source: picture,
    landscape: session.world.cards.get(code)?.type === "quest",
    // A revealed quest stage reads its B side.
    text: (key !== code ? sideText(code, "B") : null) ?? session.facts.get(code)?.text ?? standInText(session.world.cards, code, (base) => session.facts.get(base)?.text ?? null),
    notApplied: lost ? null : notApplied(code, session.world.cards.get(code)?.type, session.facts.get(code)?.text ?? null, undefined, w),
  };
}
