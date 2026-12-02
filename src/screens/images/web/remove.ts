// Remove, on the web app's Pictures page (docs/architecture.md, Web app; docs/design-system.md, Pictures on this device): a group's pictures that no other kept group holds, or every file the page kept,
// are deleted from the large-file cache, and nothing else is written: no save and no deck is touched. A Remove against work in flight settles in the runner (`discard`): a picture whose fetch
// was on the way is not kept and is not counted as landed, so a removed picture does not come back.
import { heldKeys, isHeld, markDropped } from "./here";
import { removableKeys, groupKind, groupName } from "./plan";
import { campaignKeys, entryKeys, everythingKeys, openFiles, session, state, tell } from "./session";
import { withoutEntry, type Mode } from "./state";

async function deleteKeys(keys: readonly string[]): Promise<void> {
  const cache = await openFiles();
  if (!cache) return;
  const dropped: string[] = [];
  for (const key of keys) {
    const url = session.files.urlOf(key);
    if (url && (await cache.delete(url))) dropped.push(key);
  }
  markDropped(dropped);
  session.estimated = null;
  if (state().noRoom) state().setRuntime({ noRoom: null });
}

/** Remove: the group's pictures no other kept group uses are deleted, the group goes, and no save and no deck is touched (the settings row is the only data written). */
export async function removeGroup(id: string): Promise<void> {
  if (!session.started) return;
  const others = state().prefs.entries.filter((entry) => entry.id !== id).map(entryKeys);
  // A campaign's Remove covers the whole campaign, whatever part of it the queue asked for; a deck's covers its cards.
  const whole = groupKind(id) === "campaign" ? campaignKeys(groupName(id)) : entryKeys(state().prefs.entries.find((entry) => entry.id === id) ?? { id });
  state().update({ entries: withoutEntry(state().prefs.entries, id), ...(state().prefs.mode === "everything" ? { mode: "play" as Mode } : {}) });
  // The fetches on the way are thrown away before the cache is read, so what they bring cannot come back after the delete.
  await session.runner?.discard(new Set(whole));
  await deleteKeys(removableKeys(whole, others).filter((key) => isHeld(key)));
  tell();
}

/** Remove all: every file the page kept, pictures, booklets and music. The saves, the decks and the settings stay. */
export async function removeEverything(): Promise<void> {
  if (!session.started) return;
  state().update({ entries: [], mode: state().prefs.mode === "everything" ? "play" : state().prefs.mode });
  await session.runner?.discard(new Set(everythingKeys()));
  await deleteKeys([...heldKeys()]);
  tell();
}
