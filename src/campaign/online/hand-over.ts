// A game that leaves its room (docs/architecture.md, Online session, Seats in play; docs/plans/online-multiplayer.md, section 15): the standalone game one device writes when the other player gave it their seat, when it
// took a seat after a week of absence, or when a stopped table's player goes on alone. It is the dealt loadout of both decks, the seed, the intents that stand (the log without its undone entries) with their checks,
// and, for a repaired game, the state the log starts from: the session's own record of the game (`ActiveScenario`), which a local game replays as it is. The game is two-handed on one device, and it has no `own`
// seat, so its feats read both decks as a local two-handed game's do (docs/architecture.md, Run facts). The deck ids stay the online marker (`ONLINE_DECK_ID`): the briefing needs one to deal, and no saved deck of this device stands behind it. Pure.
import type { ActiveScenario } from "../replay.ts";
import type { StandaloneGame, StandaloneLoadout } from "../standalone.ts";

/** The id of the standalone game a room's game becomes: one for each room, so writing it twice writes one game. */
export const handOverId = (code: string): string => `online-${code}`;

export function handOverGame(input: { code: string; campaignId: string; loadout: StandaloneLoadout; active: ActiveScenario }): StandaloneGame {
  const { loadout, active } = input;
  return {
    id: handOverId(input.code),
    campaignId: input.campaignId,
    scenarioId: loadout.scenarioId,
    seatCount: 2,
    loadout,
    active,
    result: null,
  };
}
