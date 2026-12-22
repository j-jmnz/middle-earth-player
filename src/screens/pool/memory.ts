// What the deck editor keeps of its pool while the window moves it between layouts (docs/design-system.md, Deck builder): each layout
// mounts a pool of its own, so the search and the filters wait here. A plain holder: a pool writes it after a change and reads it
// once, when it mounts.
import type { PoolFilter } from "./filter";

export type PoolKept<Request> = { search: string; filter: PoolFilter; inDeck: boolean; request: Request };

export type PoolMemory<Request> = { read: () => PoolKept<Request> | null; write: (next: PoolKept<Request> | null) => void };

export function poolMemory<Request>(): PoolMemory<Request> {
  let held: PoolKept<Request> | null = null;
  return {
    read: () => held,
    write: (next) => {
      held = next;
    },
  };
}
