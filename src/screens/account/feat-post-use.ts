// What the share sheet and a feat's sheet read of the account to post to the Discord server (feat-post.ts): the standing, the Discord name, whether the first post was confirmed, whether this item has a live post,
// and the three actions. The one file outside the Saves pages that the feats screens import from this module (scripts/checks/account-contained.test.ts). Nothing is read or sent while the account server is not live.
import { useEffect, useState } from "react";
import { useStore } from "zustand";

import type { PostOutcome, PostRequest } from "../../campaign/feats/share/post.ts";
import { confirmPosting, livePosts, postToDiscord, refreshLivePosts, removeDiscordPost, standingOf, type Standing } from "./feat-post";
import { accountLive } from "./host";
import { deviceIo } from "./device-io";

export type Posting = {
  /** Null while the device's record is read, and always null when the account server is not live: the sheet shows no Discord control then. */
  standing: Standing | null;
  /** The Discord name of a session signed in with Discord; null otherwise (the post then shows the player's name on the server). */
  name: string | null;
  confirmed: boolean;
  /** Whether this item has a live post. */
  live: boolean;
  post: (request: PostRequest) => Promise<PostOutcome>;
  remove: (id: string) => Promise<PostOutcome>;
  confirm: () => Promise<void>;
  /** Reads the record again, after an action that may have ended the session. */
  reread: () => Promise<void>;
};

type Read = { standing: Standing; name: string | null; confirmed: boolean };

async function readRecord(): Promise<Read> {
  const io = deviceIo();
  const stored = await io.tokens.read();
  return { ...standingOf(stored, io.now()), confirmed: stored.postsConfirmed };
}

/** The posting state of the item `id`. `refresh` asks the server for the live posts when the sheet opens (a feat's sheet); a share sheet that follows it reads what the feat's sheet held. `enabled` false reads nothing and sends nothing (a card the server does not take). */
export function usePosting(id: string, refresh: boolean, enabled: boolean = true): Posting {
  const live = accountLive() && enabled;
  const [read, setRead] = useState<Read | null>(null);
  const ids = useStore(livePosts, (state) => state.ids);
  useEffect(() => {
    if (!live) return undefined;
    let current = true;
    // A record that cannot be read leaves the control hidden (standing null); the sheet is never blocked.
    readRecord()
      .then((record) => {
        if (current) setRead(record);
      })
      .catch(() => undefined);
    if (refresh) refreshLivePosts(deviceIo()).catch(() => undefined);
    return () => {
      current = false;
    };
  }, [live, refresh]);
  const reread = async () => setRead(await readRecord());
  const post = (request: PostRequest) => postToDiscord(deviceIo(), request);
  const remove = (one: string) => removeDiscordPost(deviceIo(), one);
  const confirm = async () => {
    await confirmPosting(deviceIo());
    setRead((was) => (was ? { ...was, confirmed: true } : was));
  };
  return {
    standing: live ? (read?.standing ?? null) : null,
    name: read?.name ?? null,
    confirmed: read?.confirmed ?? false,
    live: read?.standing === "ready" && ids !== null && ids.has(id),
    post,
    remove,
    confirm,
    reread,
  };
}
