// The Worker's RPC surface (docs/discord-issues.md, Feats): the account server's `BOT` service binding calls these methods; nothing else does, and the Worker's HTTP routes stay for Discord and GitHub. A
// method takes ids and returns a plain outcome. The bot token and the Discord REST calls stay in this Worker.
import { WorkerEntrypoint } from "cloudflare:workers";

import { loadAssets } from "./assets-lazy.ts";
import type { Env } from "./env.ts";
import { postFeat, removePost, removePosts, type Existing, type PostInput, type PostOutcome, type RemoveOutcome } from "./feat-post.ts";

import { editSpectate, postSpectate, type SpectateEdit, type SpectateInput, type SpectateOutcome } from "./spectate-post.ts";
import { editTable, postTable, type EditOutcome, type TableEdit, type TableInput, type TableOutcome } from "./table-post.ts";
import { remind, type RemindInput, type RemindOutcome } from "./remind.ts";
import { tellOpen, type TellOpenInput, type TellOpenOutcome } from "./tell-open.ts";
import { postModReport, type ModOutcome, type ModReport } from "./mod-post.ts";
import { postReport, type ReportInput, type ReportOutcome } from "./report-post.ts";

export class FeatPoster extends WorkerEntrypoint<Env> {
  /** Checks the player is a member of the server, draws the card and posts it, or replaces the player's earlier post of the same feat. */
  post(input: PostInput): Promise<PostOutcome> {
    return postFeat(this.env, input, loadAssets);
  }

  /** Deletes one post. */
  remove(post: Existing): Promise<RemoveOutcome> {
    return removePost(this.env, post);
  }

  /** Posts a fault report (the text and the JSON file) to the reports channel. */
  postReport(input: ReportInput): Promise<ReportOutcome> {
    return postReport(this.env, input);
  }

  /** Posts a chat report to the moderators' channel, with the buttons that act on it. */
  postChatReport(input: ModReport): Promise<ModOutcome> {
    return postModReport(this.env, input);
  }

  /** Posts an open public table to the tables channel. The post is never deleted for a table: `editTable` moves it to the table's state. */
  postTable(input: TableInput): Promise<TableOutcome> {
    return postTable(this.env, input);
  }

  /** Posts a game that spectators can watch to the spectate channel. The post is never deleted for a game: `editSpectate` moves it to the game's state. */
  postSpectate(input: SpectateInput): Promise<SpectateOutcome> {
    return postSpectate(this.env, input);
  }

  /** Edits a table's post to a state (full, started, over, closed, or open again); the Join button is off once the seat cannot be taken. */
  editTable(input: TableEdit): Promise<EditOutcome> {
    return editTable(this.env, input);
  }

  /** Edits a game's post in the spectate channel to a state; the Watch button is off once the game is not in play. */
  editSpectate(input: SpectateEdit): Promise<EditOutcome> {
    return editSpectate(this.env, input);
  }

  /** Sends one reminder as a direct message to a player (Remind on Discord). */
  remind(input: RemindInput): Promise<RemindOutcome> {
    return remind(this.env, input);
  }

  /** Sends one direct message to a player who asked to be told when a public table opens (Tell me on Discord). */
  tellOpen(input: TellOpenInput): Promise<TellOpenOutcome> {
    return tellOpen(this.env, input);
  }

  /** Deletes each of the posts (an account that is deleted or joined into another) and says how many it could not. */
  removeMany(posts: Existing[]): Promise<{ failed: number }> {
    return removePosts(this.env, posts);
  }
}
