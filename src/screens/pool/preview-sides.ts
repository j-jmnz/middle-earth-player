// The large view's cards for a list screen's card sides (list-preview.tsx), read from the catalog on the tap. Apart from the hook so a test reads it in Node.
import { inArray } from "drizzle-orm";

import { cards } from "../../catalog/schema";
import type { PreviewCard } from "../../play/cards/card-preview";
import { contractSides } from "../../play/cards/contract-sides";
import type { PictureSource } from "../../play/canvas/table-canvas-types";
import { wordsNow } from "../../ui/words";
import type { useDatabases } from "../data/databases";
import { pictureFor } from "../images/lookup";
import { shownCardImage } from "../images/policy";
import { remotePictureUrl } from "../images/remote";
import { hasSideB, sideBText } from "./card-back";

/** One side of a card to show: side B reads its own picture (`<code>.B`, picture-key.ts) and its ledger lines. `label` is the line over its name ("Stage 2B"). */
export type CardSide = { code: string; side: "A" | "B"; label?: string };

// The picture a card shows now, read on the tap: its held picture in the chosen language, else its downloaded file or bundled scan, else its remote picture (images/lookup.ts).
function pictureNow(code: string, imagesrc: string | null): PictureSource | null {
  const { source } = shownCardImage({ ...pictureFor(code), imagesrc });
  if (source) return source;
  const remote = imagesrc ? remotePictureUrl(imagesrc) : null;
  return remote ? { uri: remote } : null;
}

// The preview's cards for these sides, read from the catalog in one query; a code the catalog lacks is left out.
export function previewSides(catalog: ReturnType<typeof useDatabases>["catalog"], sides: readonly CardSide[]): PreviewCard[] {
  const rows = catalog
    .select({ code: cards.code, name: cards.name, backName: cards.backName, imagesrc: cards.imagesrc, backImagesrc: cards.backImagesrc, typeCode: cards.typeCode, text: cards.text })
    .from(cards)
    .where(inArray(cards.code, [...new Set(sides.map((entry) => entry.code))]))
    .all();
  const byCode = new Map(rows.map((row) => [row.code, row]));
  // Read on the tap, as the picture is.
  const w = wordsNow();
  return sides.flatMap((entry): PreviewCard[] => {
    const row = byCode.get(entry.code);
    if (!row) return [];
    const back = entry.side === "B";
    const source = back ? pictureNow(`${entry.code}.B`, row.backImagesrc) : pictureNow(entry.code, row.imagesrc);
    const contract = contractSides(row.typeCode, row.text);
    // Side B shows its own lines or none, never side A's.
    const text = back ? sideBText(row) : (contract?.A ?? row.text ?? null);
    const role = entry.label ?? (back || hasSideB(row) ? (entry.side === "B" ? w.sideB : w.sideA) : null);
    // Side B takes the title it prints where it has its own (the Storm the Castle stages).
    return [{ code: entry.code, ...(back ? { side: "B" as const } : {}), name: (back ? row.backName : null) ?? row.name, source, landscape: row.typeCode === "quest", text, ...(role ? { role } : {}) }];
  });
}
