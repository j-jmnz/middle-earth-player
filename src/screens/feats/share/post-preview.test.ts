// The first post's preview (post-preview.ts): the card the post sends, in the Post size, with the game only when the post sends it, and the panel's drawing only when it is that card.
import { describe, expect, it } from "vitest";

import type { PostGame } from "../../../campaign/feats/share/post.ts";
import { EARNED_ON, FEAT, FEAT_NO_GAME } from "../../../campaign/feats/share/samples.ts";
import { postPreview } from "./post-preview";
import type { Sharing } from "./share-fields";
import type { Drawn } from "./use-drawn-card";

const GAME: PostGame = { scenarioId: "passage-through-mirkwood", seats: [["01001", "01002", "01003"]], difficulty: "Normal", rounds: 7 };
const WITH_GAME: Sharing = { ...FEAT, post: { kind: "feat", id: "the-three-hunters", earnedOn: EARNED_ON, game: GAME } };
// Three seats: the server refuses the game's shape, so the post goes without it.
const UNFIT: Sharing = { ...WITH_GAME, post: { ...WITH_GAME.post, game: { ...GAME, seats: [["01001"], ["01002"], ["01003"]] } } };
const NO_GAME: Sharing = { ...FEAT_NO_GAME, post: { kind: "feat", id: "spider-slayer", earnedOn: EARNED_ON, game: null } };
const DRAWN: Drawn = { status: "drawing" };

describe("the first post's preview", () => {
  it("keeps the game while the switch is on, and reuses the panel's Post drawing", () => {
    const preview = postPreview(WITH_GAME, true, "dark", "post", DRAWN);
    expect(preview.card.game).toEqual(FEAT.game);
    expect(preview.look).toBe("dark");
    expect(preview.drawn).toBe(DRAWN);
  });

  it("leaves the game out while the switch is off, and still reuses the panel's Post drawing, which has no game either", () => {
    const preview = postPreview(WITH_GAME, false, "light", "post", DRAWN);
    expect(preview.card.game).toBeNull();
    expect(preview.drawn).toBe(DRAWN);
  });

  it("draws its own card while the panel shows the Story size, rows on or off", () => {
    expect(postPreview(WITH_GAME, true, "light", "story", DRAWN)).toMatchObject({ drawn: null });
    expect(postPreview(WITH_GAME, false, "light", "story", DRAWN)).toMatchObject({ drawn: null, card: { game: null } });
  });

  it("drops a game the post leaves out for its shape, and then draws its own card, since the panel's has the game", () => {
    const preview = postPreview(UNFIT, true, "light", "post", DRAWN);
    expect(preview.card.game).toBeNull();
    expect(preview.drawn).toBeNull();
  });

  it("shows a card with no game as it is", () => {
    const preview = postPreview(NO_GAME, true, "light", "post", DRAWN);
    expect(preview.card).toBe(NO_GAME);
    expect(preview.drawn).toBe(DRAWN);
  });
});
