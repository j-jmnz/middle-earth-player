// Which pictures the web app can show now (docs/architecture.md, Web app). A picture is shown when it is on the device (kept in the large-file cache), or when the page is online and its
// last load did not fail; otherwise the card is drawn as its text, as a card with no picture always is. Module state outside React, read by `scan-map.canvaskit.ts` on every lookup and by the hooks
// below through `useSyncExternalStore`. Changes are announced at most every ANNOUNCE_MS, so a download of thousands of pictures costs a screen a render a quarter second, and the table is told
// only when a picture it was drawing as text has arrived (`epoch`), never for the others.

/** The longest a change waits before the screens are told (ms). */
export const ANNOUNCE_MS = 250;
// The keys asked for while unavailable that the table has not been told about yet: bounded, the oldest dropped.
const ABSENT_LIMIT = 400;

const held = new Set<string>();
const failed = new Set<string>();
const absent = new Set<string>();
let online = true;
let epochValue = 0;
let versionValue = 0;

const keyListeners = new Map<string, Set<() => void>>();
const epochListeners = new Set<() => void>();
const versionListeners = new Set<() => void>();
const dirtyKeys = new Set<string>();
let epochDirty = false;
let versionDirty = false;
let timer: ReturnType<typeof setTimeout> | null = null;

/** Whether the picture of this key can be shown now. */
export function isHere(key: string): boolean {
  return held.has(key) || (online && !failed.has(key));
}

/** Whether the picture of this key is kept on the device. */
export function isHeld(key: string): boolean {
  return held.has(key);
}

/** The keys kept on the device, live: read it, never change it. */
export function heldKeys(): ReadonlySet<string> {
  return held;
}

export function isOnline(): boolean {
  return online;
}

/** A lookup found the key unavailable: remember it, so its arrival tells the table. */
export function noteAbsent(key: string): void {
  if (absent.has(key)) return;
  if (absent.size >= ABSENT_LIMIT) {
    const oldest = absent.values().next().value;
    if (oldest !== undefined) absent.delete(oldest);
  }
  absent.add(key);
}

function touch(key: string): void {
  dirtyKeys.add(key);
  versionDirty = true;
  if (absent.delete(key)) epochDirty = true;
  schedule();
}

function schedule(): void {
  if (timer != null) return;
  timer = setTimeout(flush, ANNOUNCE_MS);
}

/** Tells the listeners of what changed since the last call. The timer calls it; a test calls it. */
export function flush(): void {
  if (timer != null) clearTimeout(timer);
  timer = null;
  const keys = [...dirtyKeys];
  dirtyKeys.clear();
  const tellEpoch = epochDirty;
  const tellVersion = versionDirty;
  epochDirty = false;
  versionDirty = false;
  for (const key of keys) for (const listener of keyListeners.get(key) ?? []) listener();
  if (tellEpoch) {
    epochValue += 1;
    for (const listener of epochListeners) listener();
  }
  if (tellVersion) {
    versionValue += 1;
    for (const listener of versionListeners) listener();
  }
}

/** Keys that are on the device now (a picture landed, or the cache was read at start). */
export function markHeld(keys: Iterable<string>): void {
  for (const key of keys) {
    if (held.has(key)) continue;
    held.add(key);
    failed.delete(key);
    touch(key);
  }
}

/** Keys that are no longer on the device (a Remove). */
export function markDropped(keys: Iterable<string>): void {
  for (const key of keys) {
    if (held.delete(key)) touch(key);
  }
}

/** The picture of this key failed to load while the page believed it was online: draw the card as text until a change of network or the file lands. */
export function markFailed(key: string): void {
  if (held.has(key) || failed.has(key)) return;
  failed.add(key);
  touch(key);
}

/** The network came or went. Every picture not on the device is shown or not by it, so every screen and the table are told; a failed load is tried again. */
export function setOnline(next: boolean): void {
  if (online === next) return;
  online = next;
  if (next) failed.clear();
  announceAll();
}

/** Every picture may now be shown or not (the network changed, or the map gained entries): every screen and the table are told. */
export function announceAll(): void {
  epochDirty = true;
  versionDirty = true;
  for (const listeners of keyListeners.values()) for (const listener of listeners) listener();
  schedule();
}

export function subscribeKey(key: string, listener: () => void): () => void {
  const group = keyListeners.get(key) ?? new Set<() => void>();
  group.add(listener);
  keyListeners.set(key, group);
  return () => {
    group.delete(listener);
    if (group.size === 0) keyListeners.delete(key);
  };
}

export function subscribeEpoch(listener: () => void): () => void {
  epochListeners.add(listener);
  return () => {
    epochListeners.delete(listener);
  };
}

export function subscribeVersion(listener: () => void): () => void {
  versionListeners.add(listener);
  return () => {
    versionListeners.delete(listener);
  };
}

/** Moves on when a picture the table drew as text can now be shown, or the network changed. */
export function epoch(): number {
  return epochValue;
}

/** Moves on when any picture arrives or leaves. */
export function version(): number {
  return versionValue;
}

/** Back to nothing kept, for a test. */
export function resetHere(): void {
  held.clear();
  failed.clear();
  absent.clear();
  dirtyKeys.clear();
  keyListeners.clear();
  epochListeners.clear();
  versionListeners.clear();
  if (timer != null) clearTimeout(timer);
  timer = null;
  online = true;
  epochValue = 0;
  versionValue = 0;
  epochDirty = false;
  versionDirty = false;
}
