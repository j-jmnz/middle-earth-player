// What a tap does to the row of attachments the Avatars look opens over a host (layout/avatar-fan.ts, docs/plans/avatar-table-view.md, Attachments, shadow cards and
// tokens): the first tap on an avatar that holds a card the moment asks about opens the row (with the host as its first disc when the moment asks about the host too),
// a tap on a card of the row picks it as any card is picked, a second tap on the avatar closes the row (a host the moment asks about is picked then, as the first disc
// is), and a tap on any other card closes it and goes on. Pure, so the hook (use-table-choice.ts) and a test read the same rule.
import type { ReduceContext } from "../../../rules/engine/reduce.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";

import { avatarStats } from "../../cards/avatar/avatar-stats.ts";
import { drawnOnAvatar } from "../../layout/slots.ts";
import { areaRoleOf } from "../../store/stormcaller-table.ts";

/** Whether a card is an attachment the Avatars look draws as a diamond on its host (a host that is an avatar; a card of the Stormcaller's area stays a card, so its attachments are not), so it is on the table while its host is and a tap on the host opens it. */
export function attachedOnAvatar(game: ScenarioState, ctx: ReduceContext, cardId: string): boolean {
  const held = game.cards[cardId];
  const host = held?.host != null ? game.cards[held.host] : undefined;
  return held != null && host != null && host.attachments.includes(cardId) && drawnOnAvatar(host, held) && areaRoleOf(game, host.id) == null && avatarStats(game, ctx, host.id) != null;
}

/** `open`: open the row of this host. `close`: close it and stop. `drop`: close it and go on with the tap. `go`: the row is not in play; go on with the tap. */
export type FanTap = "open" | "close" | "drop" | "go";

/**
 * `asked`: the cards the open moment asks about (`tappable`). `shown`: the host whose row is open, or null. `attached`: whether a card is an attachment the
 * look draws as a diamond (so it is on the table while its host is).
 */
export function fanTap(game: ScenarioState, asked: ReadonlySet<string>, cardId: string, shown: string | null, attached: (cardId: string) => boolean): FanTap {
  if (shown === cardId) return asked.has(cardId) ? "go" : "close";
  const host = game.cards[cardId];
  if (host && host.attachments.some((id) => asked.has(id) && attached(id))) return "open";
  if (shown != null && game.cards[shown]?.attachments.includes(cardId) !== true) return "drop";
  return "go";
}
