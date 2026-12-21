// A run was written or taken back: what depends on the run records (a progression's computed collection, src/screens/progression/computed.ts) reads them again. Listeners are called once, in order, after the write.
const listeners = new Set<() => void>();

/** Calls `listener` after each run that is written or deleted. Returns the unsubscribe. */
export function onRunsChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifyRunsChanged(): void {
  for (const listener of listeners) listener();
}
