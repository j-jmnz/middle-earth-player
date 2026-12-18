// What the table does when a decision comes to the player (docs/architecture.md, Online session, The decision cue): one sound and one haptic tick, a line at the top of the play area for a few seconds, and on the web and the
// desktop the tab's title and, when the player allowed it, a system notification while the window is hidden. The online store says when (`cues`: a live move of the other player, never a replay, an automatic answer or a first open);
// this hook only does the cue. The title and the notification go when the player acts (`watching`, the asked seat is the other player's again) or the window comes to the front. Every timer and listener is released when the table
// is left or hidden, and the effect is safe to run again.
import { useEffect, useEffectEvent, useState } from "react";

import type { DecisionCue, OnlineStore } from "../../../campaign/online";
import type { ReduceContext, TableStore } from "../../../play/store/store";
import { nameOfCard } from "../../../play/store/signal-facts";
import { createDecisionNotice } from "../../../ui/notice/decision-notice";
import { decisionFeedback } from "../../../ui/sound/feedback";
import { tableSettings } from "../../../ui/table-settings";
import { cueLine, moveWordsOf, noticeBody, tabTitle } from "./words";
import { useWords } from "../../../ui/words";

/** How long the line stays at the top of the play area. */
export const CUE_LINE_MS = 4000;

/** The line to draw now, or null: it shows while the table still asks the player, never after they acted. While the connection is down (`down`) the line is held, its four seconds not yet running, and it shows when the connection is back. */
export function useDecisionCue({ store, table, ctx, scenario, watching, down }: { store: OnlineStore; table: TableStore; ctx: ReduceContext; scenario: string; watching: boolean; down: boolean }): string | null {
  const w = useWords();
  const [told, setTold] = useState<{ n: number; line: string } | null>(null);
  const [notice] = useState(createDecisionNotice);
  const fire = useEffectEvent((cue: DecisionCue) => {
    const settings = tableSettings.getState().settings;
    const now = table.getState();
    const other = now.seatNames[cue.by] ?? w.onDeOtherPlayer;
    const move = moveWordsOf(cue.intent, (cardId) => nameOfCard(now.game, ctx, cardId), now.moment?.kind === "sent" ? now.moment.before : undefined);
    decisionFeedback({ sound: settings.decisionSound, haptic: settings.decisionHaptic });
    notice.raise({ title: tabTitle(scenario, w), body: noticeBody(other, move, w), notify: settings.decisionNotify });
    setTold({ n: cue.n, line: cueLine(other, move, w) });
  });
  useEffect(() => {
    const off = store.cues(fire);
    return () => {
      off();
      notice.dispose();
    };
  }, [store, notice]);
  // The player acted: the table asks the other player again, so the title goes back and the notification closes.
  useEffect(() => {
    if (watching) notice.clear();
  }, [watching, notice]);
  const shown = told?.n;
  useEffect(() => {
    if (shown === undefined || down) return;
    const timer = setTimeout(() => setTold(null), CUE_LINE_MS);
    return () => clearTimeout(timer);
  }, [shown, down]);
  return watching || down || told === null ? null : told.line;
}
