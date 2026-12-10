// The copy text of a share (leaf of src/campaign/feats/share): plain lines, built on the device, sent nowhere.
import { SHARE_WORDS, dateLine, gameLine, seatLines, type ShareFields } from "./fields.ts";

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
