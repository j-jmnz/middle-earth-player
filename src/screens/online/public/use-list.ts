// The public list on screen (docs/plans/online-multiplayer.md, 10): the rows the lobby shows, joined to each answer of the server without moving, and what the last ask came to. The poll runs while the screen is shown and
// the player is signed in; a screen React Activity hides tears the effect down and starts it again on show, so a return asks at once.
import { useEffect, useEffectEvent, useRef, useState } from "react";

import type { AccountIo } from "../../account/io";
import { mergeRows, sortedRows, type Order, type ShownRow } from "./list";
import { pollPublic } from "./poll";

export type PublicState = { rows: readonly ShownRow[]; now: number; status: "loading" | "ready" | "failed" | "signed-out" };

/** `refresh` asks at once and sorts the answer afresh (the player pulled to refresh or changed the order or a filter). */
export function usePublicList(io: AccountIo, enabled: boolean, order: Order): PublicState & { refresh: () => void } {
  const [state, setState] = useState<PublicState>({ rows: [], now: 0, status: "loading" });
  const sortNext = useRef(true);
  const poll = useRef<ReturnType<typeof pollPublic> | null>(null);
  const onList = useEffectEvent((tables: Parameters<typeof mergeRows>[1], now: number) => {
    const sort = sortNext.current;
    sortNext.current = false;
    setState((before) => {
      const merged = mergeRows(before.rows, tables, now, sort);
      return { rows: sort ? sortedRows(merged, order) : merged, now, status: "ready" };
    });
  });
  useEffect(() => {
    if (!enabled) return undefined;
    const handle = pollPublic(io, {
      onList: (list) => onList(list.tables, list.now),
      onFailure: (reason) => setState((before) => ({ ...before, status: reason === "unauthorized" ? "signed-out" : "failed" })),
    });
    poll.current = handle;
    return () => {
      handle.stop();
      poll.current = null;
    };
  }, [io, enabled]);
  const refresh = (): void => {
    sortNext.current = true;
    poll.current?.now();
  };
  return { ...state, refresh };
}
