// The URL of a card's side B picture, read by the catalog build (scripts/build/catalog.ts) and by the picture sync
// (sources/pictures.ts), which pins it for a card outside the scan scope.
import type { Card } from "../../src/catalog/card-facts.ts";

// The side B picture the phone downloads for a card lying on its B side (a quest stage, a campaign card, an Upgraded ship): the ledgered
// back, else a back from `imageUrls` (a Hall of Beorn quest stage's `<name>-<stage>B.jpg`, then a DragnCards `<guid>.B.jpg`), else none
// (docs/brief.md, Card images).
export function backPictureOf(card: Pick<Card, "code" | "type" | "back" | "printings">, backs: ReadonlyMap<string, string>): string | null {
  const ledgered = backs.get(card.code);
  if (ledgered) return ledgered;
  const urls = card.printings.flatMap((printing) => printing.imageUrls ?? []);
  // A campaign card's Hall of Beorn front is its `<title>-SetupA.jpg`; its back is the `SetupB` picture beside it (a full-colour scan with the Resolution text, checked
  // online for the Angmar Awakened Campaign Expansion's nine campaign cards; no source lists the URL).
  const setup = card.type === "campaign" ? urls.find((url) => url.includes("hallofbeorn") && url.endsWith("-SetupA.jpg")) : undefined;
  // A two-sided contract's Hall of Beorn front is its `<title>-SideA.jpg`; its back is the `SideB` picture beside it (checked online for the six
  // two-sided contracts, 2026-11-18; no source lists the URL).
  const contract = card.type === "contract" && card.back ? urls.find((url) => url.includes("hallofbeorn") && url.endsWith("-SideA.jpg")) : undefined;
  if (contract) return contract.replace(/-SideA\.jpg$/, "-SideB.jpg");
  return urls.find((url) => url.includes("hallofbeorn") && /-\d+B\.jpg$/.test(url)) ?? urls.find((url) => url.includes("dragncards") && url.endsWith(".B.jpg")) ?? (setup ? setup.replace(/-SetupA\.jpg$/, "-SetupB.jpg") : null);
}
