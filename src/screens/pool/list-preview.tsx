// The long-press preview for a screen that lists cards (a pack, the card pool): a row hands over its code, name and the
// picture it already shows, and the screen draws the preview over everything as its last child. A screen that names cards in its
// text (the campaign log, the path's pool) hands over only the code (`openCode`): the name and the picture are looked up on the tap.
// `openSides` opens several card sides in one preview, the first large and the rest in its strip (the briefing's quest cards). A two-sided
// card (a quest stage, a campaign card, a contract: card-back.ts) always opens on side A with side B in its strip, each with its own lines
// (contract-sides.ts; issue #414).
import { eq, inArray } from "drizzle-orm";
import { useRouter } from "expo-router";
import { useCallback, useState } from "react";

import { cards } from "../../catalog/schema";
import { wordsNow } from "../../ui/words";
import { CardPreview, type PreviewCard } from "../../play/cards/card-preview";
import { contractSides } from "../../play/cards/contract-sides";
import type { PictureSource } from "../../play/canvas/table-canvas-types";
import { useDatabases } from "../data/databases";
import { hasSideB, sideBText } from "./card-back";

import { shownCardImage } from "../images/policy";
import { remotePictureUrl } from "../images/remote";
import { pictureFor } from "../images/lookup";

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
function previewSides(catalog: ReturnType<typeof useDatabases>["catalog"], sides: readonly CardSide[]): PreviewCard[] {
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

// The sides a card's preview opens on: a two-sided card's two (card-back.ts), else its side A alone.
function sidesOf(catalog: ReturnType<typeof useDatabases>["catalog"], code: string): CardSide[] {
  const row = catalog.select({ code: cards.code, typeCode: cards.typeCode, text: cards.text, backImagesrc: cards.backImagesrc }).from(cards).where(eq(cards.code, code)).get();
  return row && hasSideB(row) ? [{ code, side: "A" }, { code, side: "B" }] : [{ code, side: "A" }];
}

// `details: false` leaves out the Details button: the card screen opens its own card's preview, and Details would push the same screen.
export function useListPreview(options?: { details?: boolean }) {
  const details = options?.details ?? true;
  const router = useRouter();
  const { catalog } = useDatabases();
  const [card, setCard] = useState<PreviewCard | null>(null);
  // The cards in the preview's strip after the first (openSides).
  const [related, setRelated] = useState<readonly PreviewCard[]>([]);
  const open = useCallback(
    (code: string, name: string, source: PictureSource | null) => {
      const row = catalog.select({ code: cards.code, typeCode: cards.typeCode, text: cards.text, backImagesrc: cards.backImagesrc }).from(cards).where(eq(cards.code, code)).get();
      const contract = contractSides(row?.typeCode, row?.text);
      const twoSided = row != null && hasSideB(row);
      // A two-sided card keeps the picture its row already shows on side A, and reads side B on the tap.
      setCard({ code, name, source, landscape: row?.typeCode === "quest", text: contract?.A ?? row?.text ?? null, ...(twoSided ? { role: "Side A" } : {}) });
      setRelated(twoSided ? previewSides(catalog, [{ code, side: "B" }]) : []);
    },
    [catalog],
  );
  const openSides = useCallback(
    (sides: readonly CardSide[]) => {
      const [first, ...rest] = previewSides(catalog, sides);
      if (!first) return;
      setCard(first);
      setRelated(rest);
    },
    [catalog],
  );
  const openCode = useCallback(
    (code: string) => {
      const [first, ...rest] = previewSides(catalog, sidesOf(catalog, code));
      if (!first) return;
      setCard(first);
      setRelated(rest);
    },
    [catalog],
  );
  const close = useCallback(() => setCard(null), []);
  const overlay = card ? (
    <CardPreview key={card.code} card={card} related={related} onClose={close} onDetails={details ? (code) => router.push({ pathname: "/card/[code]", params: { code } }) : null} />
  ) : null;
  return { open, openCode, openSides, overlay };
}
