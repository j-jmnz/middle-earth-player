// The prepared answer of an online table, in the table's view (docs/design-system-table.md, Live signals): binds the runner that sends it when its question comes, and gives the view the answer and the line that says one went.
import { useEffect, useSyncExternalStore } from "react";
import { useStore } from "zustand";

import type { OnlineStore } from "../../../campaign/online";
import type { Prepared } from "../../../play/store/prepared";
import type { ReduceContext, TableStore } from "../../../play/store/store";
import { bindPrepared, holderOf, type PreparedHolder } from "./prepared";

export type PreparedNow = { holder: PreparedHolder; prepared: Prepared | null; line: string | null };

export function usePrepared(online: OnlineStore, table: TableStore, ctx: ReduceContext, seat: number | null): PreparedNow {
  const holder = holderOf(online);
  const prepared = useSyncExternalStore(holder.subscribe, holder.get);
  const line = useSyncExternalStore(holder.subscribe, holder.line);
  const round = useStore(table, (state) => state.game.round);
  // The answer the row kept goes back once the table shows the round it was made in (a table that is catching up shows an earlier one first).
  useEffect(() => {
    if (seat !== null) holder.restore(round);
  }, [holder, seat, round]);
  useEffect(() => {
    if (seat === null) return;
    const stop = bindPrepared(holder, table, online, ctx, seat);
    return () => {
      stop();
      holder.stop();
    };
  }, [holder, table, online, ctx, seat]);
  return { holder, prepared, line };
}
