// The lobby's read of the public list (docs/plans/online-multiplayer.md, 10): one ask, then the next a few seconds after the answer, so two asks never overlap and a slow server is not hammered. It stops for good on a refusal
// that a new ask will not change (the session ended, or the rate limit, until its wait is over). The answer's rows are joined to the screen's by `mergeRows`, so a row does not move while the player reads.
import { listPublicTables, type Reason } from "../../account/api";
import type { PublicList } from "../../account/answers-lobby";
import type { AccountIo } from "../../account/io";

/** The seconds between answers and the next ask. */
export const POLL_MS = 5000;

export type PollHandlers = { onList(list: PublicList): void; onFailure(reason: Reason, retryAfter?: number): void };

/** Starts asking. `now()` asks at once (the player pulled to refresh or changed a filter); `stop()` cancels the timer and drops an answer that is still on its way. */
export function pollPublic(io: AccountIo, handlers: PollHandlers, ms: number = POLL_MS): { now(): void; stop(): void } {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let current = true;
  let asking = false;
  const clear = (): void => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };
  const ask = async (): Promise<void> => {
    if (asking || !current) return;
    asking = true;
    clear();
    const answer = await listPublicTables(io);
    asking = false;
    if (!current) return;
    if (answer.ok) handlers.onList(answer.value);
    else handlers.onFailure(answer.refusal.reason, answer.refusal.retryAfter);
    // A session that ended asks no more; any other failure is asked again on the same beat.
    if (!answer.ok && answer.refusal.reason === "unauthorized") return;
    timer = setTimeout(() => void ask(), !answer.ok && answer.refusal.reason === "rate_limited" ? Math.max(ms, (answer.refusal.retryAfter ?? 60) * 1000) : ms);
  };
  void ask();
  return {
    now: () => void ask(),
    stop: () => {
      current = false;
      clear();
    },
  };
}
