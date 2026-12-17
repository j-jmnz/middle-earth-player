// What the table does when it comes into view (docs/architecture.md, Online session, Since your last move): it reads the last log number this device showed (the row's `shown_n`), asks `missedMoves` what the other player did
// after it and, when some of it has words, holds the sheet's lines until the player closes it. The number moves forward whenever the table is live in view, so a move the player watched is never listed. The decision is
// made when the table is first live in a visit and after a real gap (`visit.ts`); the visit is reset when the screen is hidden or left, so a screen React Activity shows again decides again, and a number that already moved
// past the entries lists none of them twice. A spectator keeps no row and sees no sheet. Every effect is safe to run again.
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import type { OnlineStore } from "../../../campaign/online";
import { nameOfCard } from "../../../play/store/signal-facts";
import type { ReduceContext, TableStore } from "../../../play/store/store";
import { readOnlineShown, writeOnlineShown } from "../../data/online-games";
import { moveWordsOf } from "../decision/words";
import { appliedOf, statusOfSnapshot, useStoreValue } from "../use-store-value";
import { decideSince, type SinceView } from "./decide";
import { sinceKicker } from "./words";
import { FRESH_VISIT, stepVisit, type Visit } from "./visit";
import { useWords } from "../../../ui/words";

export function useSince({ store, table, ctx, user, code, spectating }: { store: OnlineStore; table: TableStore; ctx: ReduceContext; user: BaseSQLiteDatabase<"sync", unknown>; code: string; spectating: boolean }): { since: SinceView | null; close: () => void } {
  const w = useWords();
  const live = useStoreValue(store, statusOfSnapshot).kind === "live";
  const applied = useStoreValue(store, appliedOf);
  const [since, setSince] = useState<SinceView | null>(null);
  const visit = useRef<Visit>(FRESH_VISIT);
  const decide = useEffectEvent(() => {
    const session = store.session;
    const now = table.getState();
    const other = session.seat === null ? w.onDeOtherPlayer : (now.seatNames[session.seat === 0 ? 1 : 0] ?? w.onDeOtherPlayer);
    const view = decideSince({
      marks: { read: () => readOnlineShown(user, code), write: (n) => writeOnlineShown(user, code, n) },
      entries: session.entries,
      seat: session.seat,
      applied: session.applied,
      words: (intent) => moveWordsOf(intent, (cardId) => nameOfCard(now.game, ctx, cardId)),
      other,
      kicker: sinceKicker(now.game.round, now.game.phase, w),
    });
    if (view) setSince(view);
  });
  const mark = useEffectEvent(() => writeOnlineShown(user, code, store.session.applied));
  useEffect(() => {
    if (spectating) return;
    const step = stepVisit(visit.current, live, Date.now());
    visit.current = step.visit;
    if (step.act === "decide") decide();
    else if (step.act === "mark") mark();
  }, [live, applied, spectating]);
  // A screen that is hidden or left ends the visit: shown again, it decides again.
  useEffect(
    () => () => {
      visit.current = FRESH_VISIT;
    },
    [],
  );
  return { since, close: () => setSince(null) };
}
