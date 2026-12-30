// What the top bar and the seat dials read of the game (view.tsx hands it to the bar, and to the dials of the table that shows both players: src/play/both-players/half-dials.tsx). Each piece keeps its
// identity while the state it reads is the same.
import { useMemo } from "react";
import { useStore } from "zustand";

import { seatDialLimit } from "../../play/readouts/threat-level";
import { useDefenseTokens } from "../../play/readouts/fortress";
import { useScenarioDials, useSeatMarks } from "../../play/readouts/scenario-dials";
import { campaignTokens, heldDials, nightmareCardId, usePursuitReadout, widgetReadouts } from "../../play/readouts/widgets";
import { dialTicksSelector, threatSelector } from "../../play/store/selectors";
import type { ReduceContext, ScenarioState, TableStore } from "../../play/store/store";

/** `seat`: the seat the table draws, whose campaign card the tokens are read from. */
export function useBarReads({ store, ctx, game, nameOf, seat }: { store: TableStore; ctx: ReduceContext; game: ScenarioState; nameOf: (code: string) => string; seat: number }) {
  const threatOf = useMemo(() => threatSelector(), []);
  const threats = useStore(store, (state) => threatOf(state.game));
  // The staging enemies' engagement costs, marked on each dial's meter: the one staging area's for every dial, and once stages are separate each seat's own.
  const tickOf = useMemo(() => dialTicksSelector(ctx), [ctx]);
  const tickKey = useStore(store, (state) => tickOf(state.game));
  const ticks = useMemo(() => tickKey.split("|").map((key) => (key === "" ? [] : key.split(",").map(Number))), [tickKey]);
  const widgets = useMemo(() => widgetReadouts(game), [game]);
  // The campaign card's tokens are built again only when its name or count changes.
  const campaign = useMemo(() => campaignTokens(game, ctx.effects, nameOf, seat), [game, ctx, nameOf, seat]);
  const tokenName = campaign?.name ?? null;
  const tokenCount = campaign?.tokens ?? null;
  const tokenCard = campaign?.cardId ?? null;
  const tokens = useMemo(() => (tokenName == null || tokenCount == null || tokenCard == null ? null : { name: tokenName, tokens: tokenCount, cardId: tokenCard }), [tokenName, tokenCount, tokenCard]);
  const held = useMemo(() => heldDials(game, nameOf, (code) => ctx.cards.get(code)?.type === "enemy"), [game, nameOf, ctx]);
  const pursuit = usePursuitReadout(game);
  const defense = useDefenseTokens(game, nameOf);
  const scenarioDials = useScenarioDials(game, ctx, nameOf);
  const hands = useSeatMarks(game, ctx);
  // The Nightmare setup card next to the quest deck, on Nightmare: the Eye in the top bar opens it.
  const nightmareId = useMemo(() => nightmareCardId(game), [game]);
  const limits = threats.map((threat) => seatDialLimit(game, threat.seat));
  return { threats, ticks, limits, held, hands, life: widgets.life, burdenDeck: widgets.burdenDeck, tokens, pursuit, defense, scenarioDials, nightmareId };
}
