// What a report picks (docs/online-chat-duties.md, What the build keeps and for how long): the other player's newest lines, and at most five of them. Pure, so the Report sheet's rules run in a test.
import { isPhrase, MAX_REPORT_PICKS, REPORT_CONTEXT, type ChatMessage } from "../../../campaign/online/protocol";
import type { ChatLine } from "../../../campaign/online";



/** The other seat's newest lines a report can pick, oldest first. A fixed phrase is no text a player wrote, so it is never listed. */
export function reportable(lines: readonly ChatLine[], seat: number | null): readonly ChatMessage[] {
  return lines.filter((line): line is ChatMessage => !isPhrase(line) && line.seat !== seat).slice(-REPORT_CONTEXT);
}

/** `id` picked or unpicked: a pick beyond the most is refused. */
export function toggled(picked: readonly number[], id: number): readonly number[] {
  if (picked.includes(id)) return picked.filter((one) => one !== id);
  return picked.length >= MAX_REPORT_PICKS ? picked : [...picked, id];
}
