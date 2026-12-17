// Remove, on the web app's Storage page (docs/architecture.md, Web app; docs/design-system.md, Pictures on this device): a group's files that no other kept group holds, or every file the page kept,
// are deleted from the large-file cache, and nothing else is written: no save and no deck is touched. A Remove against work in flight settles in the runner (`discard`): a file whose fetch
// was on the way is not kept and is not counted as landed, so a removed file does not come back. A Remove under Download everything leaves that mode first (fetching.ts, leaveEverything), as its
// question says.
import { languageHeldBytes, removeLanguages } from "./language";
import { leaveEverything } from "./fetching";
import { heldKeys, isHeld, markDropped } from "./here";
import { bytesOf, removableKeys, groupKind, groupName } from "../storage/plan";
import { campaignKeys, entryKeys, everythingKeys, groupKeys, openFiles, session, state, tell } from "./session";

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

// A fan-made picture's path (webapp/sw/kinds.ts, `isFanMadeKey`): the worker keeps every such path in the file cache, though no list names it.
const FAN_MADE_PATH = /^\/fan-made\/[0-9a-f]{64}$/;

// Deletes the fan-made pictures in the cache that the current file list does not name (the publisher changed them): no group counts them, so only this removes them. A list that did not load names
// none, so it removes nothing. Their size is not counted in a size line or a Remove question: the cache does not say it without reading each body.
async function deleteStaleFanMade(): Promise<void> {
  if (!state().listed) return;
  const cache = await openFiles();
  if (!cache) return;
  for (const request of await cache.keys()) {
    if (FAN_MADE_PATH.test(new URL(request.url).pathname) && session.files.keyOfUrl(request.url) === null) await cache.delete(request.url);
  }
}

// A campaign's Remove covers the whole campaign, whatever part of it the queue asked for; a deck's covers its cards; the music's and the booklets' cover every file of their kind.
function wholeOf(id: string): string[] {
  return groupKind(id) === "campaign" ? campaignKeys(groupName(id)) : groupKeys(id);
}

// The keys of the groups `ids`, each once, and of them the ones no other kept group uses.
function removableOf(ids: readonly string[]): { whole: string[]; removable: string[] } {
  const going = new Set(ids);
  const others = state().prefs.entries.filter((entry) => !going.has(entry.id)).map(entryKeys);
  const whole = [...new Set(ids.flatMap(wholeOf))];
  return { whole, removable: removableKeys(whole, others) };
}

/** The bytes a Remove of these groups frees now: their files on the device that no other kept group uses. The Remove question says it. */
export function freedBy(ids: readonly string[]): number {
  return bytesOf(removableOf(ids).removable.filter(isHeld), session.files.sizeOf);
}

/** The bytes Remove all frees: every file the page kept. */
export function freedByAll(): number {
  return bytesOf([...heldKeys()], session.files.sizeOf) + languageHeldBytes();
}

/** Remove: the groups' files no other kept group uses are deleted, the groups go, and no save and no deck is touched (the settings row is the only data written). The decks' row removes every deck's group at once. */
export async function removeGroups(ids: readonly string[]): Promise<void> {
  if (!session.started) return;
  const { removable } = removableOf(ids);
  const going = new Set(ids);
  const everything = state().prefs.mode === "everything";
  state().update({ entries: state().prefs.entries.filter((entry) => !going.has(entry.id)), ...(everything ? { mode: "play" as const } : {}) });
  // Download everything stops here, not at the next launch: its line is emptied and the groups still kept go on.
  if (everything) leaveEverything();
  // The fetches on the way are thrown away before the cache is read, so what they bring cannot come back after the delete. A file another kept group uses is not one of them: its fetch goes on.
  await session.runner?.discard(new Set(removable));
  await deleteKeys(removable.filter((key) => isHeld(key)));
  tell();
}

/** The Fan-made group's Remove all: its campaigns' groups, and every fan-made picture in the cache that the file list no longer names. */
export async function removeFanMade(ids: readonly string[]): Promise<void> {
  await removeGroups(ids);
  await deleteStaleFanMade();
}

/** Remove all: every file the page kept, pictures (the language ones too), booklets and music. The saves, the decks and the settings stay. */
export async function removeEverything(): Promise<void> {
  if (!session.started) return;
  state().update({ entries: [], mode: state().prefs.mode === "everything" ? "play" : state().prefs.mode });
  await session.runner?.discard(new Set(everythingKeys()));
  await deleteKeys([...heldKeys()]);
  await deleteStaleFanMade();
  // The language pictures are a group of the page's too (images/language/session.ts): Remove all takes them, and the cards show their English pictures again.
  await removeLanguages();
  tell();
}
