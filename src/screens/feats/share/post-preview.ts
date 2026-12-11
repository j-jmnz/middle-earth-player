// What the first post's question previews (docs/design-system-feats.md, The share sheet): the card the post sends, which is the Post size in the sheet's look, with the game's rows only when the post sends
// its game (`sendsGame`, campaign/feats/share/post.ts, so a game the server would refuse is left out of the preview as it is out of the post). Pure, so a test reads each choice.
import type { Look, SizeName } from "../../../campaign/feats/share/layout.ts";
import { sendsGame } from "../../../campaign/feats/share/post.ts";
import { withoutGame, type Sharing } from "./share-fields";
import type { Drawn } from "./use-drawn-card";

/** The size a post's card is drawn in. */
export const POST_SIZE: SizeName = "post";

/** The preview's card, its look, and the panel's drawing when it is that card (the panel shows the Post size); null has the question draw it. */
export type PostPreview = { card: Sharing; look: Look; drawn: Drawn | null };

/** The preview of a post from the panel's fields, its Show the game switch, its look and size, and the panel's own drawing (of the card the panel shows). */
export function postPreview(fields: Sharing, rows: boolean, look: Look, size: SizeName, drawn: Drawn): PostPreview {
  const card = sendsGame(fields.post, rows) ? fields : withoutGame(fields);
  // The panel draws the card with the game's rows while the switch is on and the card has them: its drawing is the post's card only in the Post size and with the same rows.
  const panelRows = rows && fields.game !== null;
  const same = size === POST_SIZE && (card.game !== null) === panelRows;
  return { card, look, drawn: same ? drawn : null };
}
