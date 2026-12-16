// The short code of the host's open table (docs/architecture.md, Online session, The short code): the account server keeps it beside the room's row, and the list of the player's tables (`GET /rooms`) carries it. The room's
// row is written when the host's first socket opens the room, so the code can come a moment after the waiting room shows; the hook asks again a few times, `SHORT_CODE_RETRY_MS` apart, and stops when the screen is left.
import { useEffect, useState } from "react";

import { listRooms } from "../../account/api";
import type { AccountIo } from "../../account/io";

export const SHORT_CODE_RETRY_MS = 2_000;
export const SHORT_CODE_TRIES = 4;

export type ShortCodeState = { kind: "loading" } | { kind: "ready"; code: string } | { kind: "none" };

/** Asks the list once: the short code of the table `room`, or null (no row yet, a failed ask, a table that has none). */
async function ask(io: AccountIo, room: string): Promise<string | null> {
  const answer = await listRooms(io);
  return answer.ok ? (answer.value.find((table) => table.code === room)?.shortCode ?? null) : null;
}

function timeout(run: () => void, ms: number): () => void {
  const timer = setTimeout(run, ms);
  return () => clearTimeout(timer);
}

/** Runs the asks one after another until a code comes or the tries end; returns the way to stop. Module level: a component holds no `try`, and a test drives it with its own timer. */
export function fetchShortCode(args: { io: AccountIo; room: string; done: (state: ShortCodeState) => void; later?: (run: () => void, ms: number) => () => void }): () => void {
  const later = args.later ?? timeout;
  let stopped = false;
  let cancel: (() => void) | null = null;
  const attempt = (n: number): void => {
    void ask(args.io, args.room).then((code) => {
      if (stopped) return;
      if (code !== null) return args.done({ kind: "ready", code });
      if (n + 1 >= SHORT_CODE_TRIES) return args.done({ kind: "none" });
      cancel = later(() => attempt(n + 1), SHORT_CODE_RETRY_MS);
    });
  };
  attempt(0);
  return () => {
    stopped = true;
    cancel?.();
  };
}


export function useShortCode(io: AccountIo, room: string): ShortCodeState {
  const [state, setState] = useState<ShortCodeState>({ kind: "loading" });
  useEffect(() => fetchShortCode({ io, room, done: setState }), [io, room]);
  return state;
}
