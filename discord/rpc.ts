// The Worker's RPC surface (docs/discord-issues.md, Feats): the account server's `BOT` service binding calls these methods; nothing else does, and the Worker's HTTP routes stay for Discord and GitHub. A
// method takes ids and returns a plain outcome. The bot token and the Discord REST calls stay in this Worker.
import { WorkerEntrypoint } from "cloudflare:workers";

import { loadAssets } from "./assets-lazy.ts";
import type { Env } from "./env.ts";
import { postFeat, removePost, removePosts, type Existing, type PostInput, type PostOutcome, type RemoveOutcome } from "./feat-post.ts";

export class FeatPoster extends WorkerEntrypoint<Env> {
  /** Checks the player is a member of the server, draws the card and posts it, or replaces the player's earlier post of the same feat. */
  post(input: PostInput): Promise<PostOutcome> {
    return postFeat(this.env, input, loadAssets);
  }

  /** Deletes one post. */
  remove(post: Existing): Promise<RemoveOutcome> {
    return removePost(this.env, post);
  }

  /** Deletes each of the posts (an account that is deleted or joined into another) and says how many it could not. */
  removeMany(posts: Existing[]): Promise<{ failed: number }> {
    return removePosts(this.env, posts);
  }
}
