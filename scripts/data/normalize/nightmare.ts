import type { Card } from "../../../src/catalog/card-facts.ts";
import { NIGHTMARE_PILES, type NightmareData, type Placement } from "../../../src/catalog/scenario-data.ts";
import { isNightmareCard, nightmareDeckOf, nightmareDeckOfCode, isNightmareBackSide, NIGHTMARE_CARD_BACKS, NIGHTMARE_CARD_PILES } from "../nightmare-defs.ts";
import { sameName, titleKey } from "./names.ts";

// A built scenario's Nightmare deck (docs/scenarios/nightmare.md, Nightmare). The setup card's side B prints the recipe: "Begin with the
// standard quest deck and encounter deck", "Remove the following cards, in the specified quantities, from the standard encounter
// deck" (one card a line, "3x Evil Crow" or "Forest Spider x3"), then shuffle the deck's own encounter cards in and place the setup
// card next to the quest deck, its side A faceup. The removals name the scenario's cards by title; a title the scenario does not
// deal, or more copies than it deals, is a problem, never a guess. The setup card is applied before the quest's Setup ("Begin with
// the standard quest deck and encounter deck"), so the Setup's searches find the Nightmare cards of the titles they name.

// One line of the removal list, in either order the cards print it.
const REMOVAL = /^(?:(\d+)\s*x\s+(.+?)|(.+?)\s+x\s*(\d+))\s*$/i;

export function removalLines(text: string | null): { name: string; copies: number }[] {
  const lines = (text ?? "").split("\n").map((line) => line.trim());
  const start = lines.findIndex((line) => /^Remove the following cards/i.test(line));
  if (start < 0) return [];
  const out: { name: string; copies: number }[] = [];
  for (const line of lines.slice(start + 1)) {
    const match = REMOVAL.exec(line);
    if (!match) break;
    const copies = Number(match[1] ?? match[4]);
    const name = (match[2] ?? match[3] ?? "").replaceAll("`", "'").trim();
    out.push({ name, copies });
  }
  return out;
}

type Named = Pick<Card, "code" | "name"> & Partial<Pick<Card, "type" | "printings">>;
type Slots = NightmareData["cards"];

// The scenario's one card a removal line names: the exact title, else the one near title (a printed typo, "Striken Dumb").
// A double-sided card prints "Cursed Caverns / Twisting Hollow" (front / back, the Grotto deck): the front names the card, the back picks the copies
// printed with that other side (`back`, the code of the other side).
export function splitSides(printed: string): { front: string; back: string | null } {
  const [front = printed, back] = printed.split(/\s+\/\s+/);
  return { front: front.trim(), back: back?.trim() ?? null };
}

// A Nightmare quest card whose Setup replaces the standard stage's staging of a card: the staged copies leave with the stage (Into the Ettenmoors Nightmare, 904202:A:1, discards enemies for the staging area where the standard stage searches for Savage Trollspawn, 10064:A:1).
const REPLACED_STAGING: Readonly<Record<string, readonly string[]>> = { "904202": ["10072"] };

function resolveRemoval(printed: string, dealt: readonly string[], byCode: ReadonlyMap<string, Named>): string[] {
  // A stage the list takes out of the quest deck is printed "Orc Outpost (quest stage 2)" or "A Weary Passage (Stage 1B)" (the Nîn-in-Eilph), or by its side B title where the stage 2 cards share their side A title (Flight from Moria's
  // "Blocked by Shadow": Hall of Beorn's slug of the quest card, Search-for-an-Exit-Blocked-By-Shadow-KD, keeps the side B title).
  const name = printed.replace(/\s*\((?:quest )?stage \d+[AB]?\)$/i, "");
  const key = titleKey(name);
  const exact = dealt.filter((code) => titleKey(byCode.get(code)?.name ?? "") === key);
  if (exact.length > 0) return exact;
  const near = dealt.filter((code) => sameName(titleKey(byCode.get(code)?.name ?? ""), key));
  if (near.length > 0) return near;
  const slug = key.replace(/\s+/g, "-");
  return dealt.filter((code) => byCode.get(code)?.type === "quest" && (byCode.get(code)?.printings ?? []).some((item) => titleKey((item.hobSlug ?? "").replace(/-[A-Za-z]+$/, "").replaceAll("-", " ")).endsWith(titleKey(slug.replaceAll("-", " ")))));
}

// The removed copies come out of the encounter deck first, then out of the piles the quest's Setup fills from it (NIGHTMARE_PILES
// order). A copy taken from such a pile leaves its slot to the Nightmare card of the same title (Nightmare Fell Rider is staged one
// per player, as the Fell Rider it replaces): the quest's Setup names the card by title. With no card of that title (Journey in the
// Dark removes all 4 Mines of Moria, the one its Setup stages too) the Setup finds none and the slot stays empty. Returns the copies
// it could not take.
function takeFromPiles(code: string, back: string | undefined, copies: number, placed: readonly Placement[], slots: Slots, removed: NightmareData["removed"], byCode: ReadonlyMap<string, Named>, problem: (text: string) => void): number {
  let left = copies;
  for (const pile of NIGHTMARE_PILES) {
    const at = placed.find((p) => p.code === code && p.pile === pile && p.back === back);
    const take = Math.min(left, at?.normal ?? 0);
    if (!at || take === 0) continue;
    left -= take;
    removed.push({ code, copies: take, pile, ...(back != null ? { back } : {}) });
    if (pile === "encounter") continue;
    const title = titleKey(byCode.get(code)?.name ?? "");
    const twin = slots.find((card) => card.pile === "encounter" && titleKey(byCode.get(card.code)?.name ?? "") === title);
    if (!twin) continue;
    // A deck the Setup prepares whole (Corsair, Uncharted) may lose more copies than the Nightmare deck reprints: the removal list thins it (The Fate of Númenor removes 2 Cursed Temple and its Uncharted reprint prints 1).
    if (twin.copies < take && pile !== "unchartedDeck" && pile !== "corsairDeck") problem(`removes ${take} ${byCode.get(code)?.name ?? code} from the ${pile} pile and its deck prints only ${twin.copies}`);
    const moved = Math.min(take, twin.copies);
    twin.copies -= moved;
    if (moved > 0) slots.push({ code: twin.code, copies: moved, pile, ...(at.perPlayer != null ? { perPlayer: at.perPlayer } : {}) });
  }
  return left;
}

export function nightmareOf(scenarioId: string, placed: readonly Placement[], cards: readonly Card[]): { data: NightmareData | null; problems: string[] } {
  const deck = nightmareDeckOf(scenarioId);
  if (!deck) return { data: null, problems: [] };
  const problems: string[] = [];
  const problem = (text: string) => problems.push(`${scenarioId}: Nightmare ${text}`);
  // A deck's cards are the Nightmare pack's codes under its prefix (the setup card has no encounter set of its own).
  const own = cards.filter((card) => isNightmareCard(card) && nightmareDeckOfCode(card.code) === deck);
  const setup = own.filter((card) => card.type === "nightmare");
  if (setup.length !== 1 || !setup[0]) return { data: null, problems: [`${scenarioId}: Nightmare deck ${deck.set} has ${setup.length} setup cards`] };
  const setupCard = setup[0];
  const byCode = new Map(cards.map((card) => [card.code, card]));
  // Only the piles a removal can take from count: a burden is never in the encounter deck.
  const takeable = placed.filter((p) => (NIGHTMARE_PILES as readonly string[]).includes(p.pile));
  const dealt = [...new Set(takeable.map((p) => p.code))];
  const copiesOf = (code: string, back?: string) => takeable.filter((p) => p.code === code && (back === undefined || p.back === back)).reduce((sum, p) => sum + p.normal, 0);
  const removed: NightmareData["removed"] = [];
  const lines = removalLines(setupCard.back?.text ?? null);
  if (lines.length === 0) problem(`setup card ${setupCard.code} prints no removal list`);
  const slots: Slots = own
    .filter((card) => card.type !== "nightmare" && card.type !== "quest" && card.quantity > 0 && !isNightmareBackSide(card.code))
    .map((card) => {
      const back = NIGHTMARE_CARD_BACKS[card.code];
      return { code: card.code, copies: card.quantity, pile: NIGHTMARE_CARD_PILES[card.code] ?? ("encounter" as const), ...(back != null ? { back } : {}) };
    });
  for (const line of lines) {
    const sides = splitSides(line.name);
    const named = resolveRemoval(sides.front, dealt, byCode);
    const code = named[0];
    if (named.length !== 1 || !code) {
      problem(`removal "${line.name}" names ${named.length} of the scenario's cards`);
      continue;
    }
    // The other side's code: the one the front's placements print under that title.
    const backs = [...new Set(takeable.filter((p) => p.code === code && p.back != null).map((p) => p.back ?? ""))].filter((item) => sides.back != null && titleKey(byCode.get(item)?.name ?? "") === titleKey(sides.back));
    if (sides.back != null && backs.length !== 1) {
      problem(`removal "${line.name}" names ${backs.length} other sides of ${sides.front}`);
      continue;
    }
    const back = backs[0];
    if (removed.some((item) => item.code === code && item.back === back)) problem(`removes ${line.name} twice`);
    if (line.copies > copiesOf(code, back)) problem(`removes ${line.copies} ${line.name}, the scenario deals ${copiesOf(code, back)}`);
    const left = takeFromPiles(code, back, line.copies, takeable, slots, removed, byCode, problem);
    if (left > 0 && line.copies <= copiesOf(code, back)) problem(`could not take ${left} of the ${line.copies} ${line.name} it removes`);
  }
  // A quest card of the deck (Conflict at the Carrock's Grimbeorn's Folly, stage 3) is recorded, not placed: which stage it stands in for is the scenario's rule.
  const questCards = own.filter((card) => card.type === "quest").map((card) => card.code).sort();
  for (const quest of questCards) {
    for (const code of REPLACED_STAGING[quest] ?? []) {
      for (const at of takeable.filter((p) => p.code === code && p.pile === "staging")) removed.push({ code, copies: at.normal, pile: "staging" });
    }
  }
  removed.sort((a, b) => a.code.localeCompare(b.code) || a.pile.localeCompare(b.pile));
  const cardsOut = slots.filter((card) => card.copies > 0).sort((a, b) => a.code.localeCompare(b.code) || a.pile.localeCompare(b.pile));
  return { data: { setupCard: setupCard.code, removed, cards: cardsOut, ...(questCards.length > 0 ? { questCards } : {}) }, problems };
}
