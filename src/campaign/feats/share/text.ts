// The copy text of a share (leaf of src/campaign/feats/share): plain lines, built on the device, sent nowhere.
import { CARD_WORDS, familyCount, scoreWords, type FamilyFields, type GameFields, type ShareCard } from "./card-fields.ts";
import { SHARE_WORDS, dateLine, gameLine, markedName, modeLine, seatLines, type ShareFields } from "./fields.ts";

/** The title line: "The Three Hunters · Silver feat", or "<name> · <list> achievement" (with the campaign) for a printed achievement. */
function titleLine(f: ShareFields): string {
  if (f.kind === "feat") return `${f.name}${SHARE_WORDS.separator}${f.label} feat`;
  const list = f.campaign ? `${f.label} (${f.campaign})` : f.label;
  return `${f.name}${SHARE_WORDS.separator}${list} achievement`;
}

/** The name and its tier or list, the condition, the game and the heroes (none when there is no game), the date, and the app's line last: the card's record in words. */
export function shareText(f: ShareFields): string {
  const lines = [titleLine(f), f.condition];
  if (f.game) {
    lines.push(gameLine(f.game));
    const seats = seatLines(f.game);
    if (seats.length > 0) lines.push(`Heroes: ${seats.join(SHARE_WORDS.seatSeparator)}`);
  }
  lines.push(dateLine(f.earnedOn), SHARE_WORDS.brand);
  return lines.join("\n");
}

/** The game card in words: the result and the scenario, the score and the game, the heroes, the feats earned (when there are some), the day and the app's line. */
function gameText(f: GameFields): string {
  const g = f.game;
  const lines = [`${CARD_WORDS.outcomeText[f.outcome]}${SHARE_WORDS.separator}${markedName(g.scenario)}`, f.score === null ? modeLine(g) : `${scoreWords(f.score)}${SHARE_WORDS.separator}${modeLine(g)}`];
  const seats = seatLines(g);
  if (seats.length > 0) lines.push(`Heroes: ${seats.join(SHARE_WORDS.seatSeparator)}`);
  if (f.feats.length > 0) lines.push(`Feats earned: ${f.feats.map((feat) => feat.name).join(", ")}`);
  lines.push(dateLine(f.endedOn), SHARE_WORDS.brand);
  return lines.join("\n");
}

/** The family card in words: the family and its count, then the feats earned and the feats not earned, each in its own line. */
function familyText(f: FamilyFields): string {
  const lines = [`${f.label}${SHARE_WORDS.separator}${f.subtitle}`, familyCount(f).words];
  const named = (earned: boolean) => f.feats.filter((feat) => feat.earned === earned).map((feat) => feat.name);
  if (named(true).length > 0) lines.push(`${CARD_WORDS.earned}: ${named(true).join(", ")}`);
  if (named(false).length > 0) lines.push(`${CARD_WORDS.notEarned}: ${named(false).join(", ")}`);
  lines.push(dateLine(f.madeOn), SHARE_WORDS.brand);
  return lines.join("\n");
}

/** The copy text of any card. */
export function cardText(card: ShareCard): string {
  if (card.kind === "game") return gameText(card);
  if (card.kind === "family") return familyText(card);
  return shareText(card);
}
