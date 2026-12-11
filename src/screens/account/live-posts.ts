// The ids of the signed-in account's live Discord posts (feat-post.ts reads and writes them; the share sheet subscribes). They belong to one account, so every end of a session and every new session clears them: another account never reads
// them as its own.
import { createStore } from "zustand/vanilla";

/** The live posts' ids; `null` until the first answer. */
export const livePosts = createStore<{ ids: ReadonlySet<string> | null }>()(() => ({ ids: null }));

export const setLivePosts = (ids: ReadonlySet<string> | null): void => livePosts.setState({ ids });

/** Forgets the posts held: a session ended or another began. */
export const forgetLivePosts = (): void => setLivePosts(null);
