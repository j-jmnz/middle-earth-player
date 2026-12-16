-- A public table's Discord post is edited to its last state and never deleted for a table that fills, starts, ends, closes or expires (docs/plans/online-ux.md, 10. The Discord post of a table). `post_view` is the state the
-- table post shows now (open, full, started, over or closed); `post_state` stays 0 not posted, 1 the post may change again, 2 its last state is written. The game's post for watchers had shared the table post's id columns;
-- both posts now stand at once, so the watchers' post has its own state, ids and view (`spectate_state`: 0, 1, 2 as above; `spectate_view`: playing, over or closed). An id stays while the table's row stays, so the
-- account's deletion can still take down a post that carries its display name (PRIVACY.md).
ALTER TABLE rooms ADD COLUMN post_view TEXT;
ALTER TABLE rooms ADD COLUMN spectate_state INTEGER NOT NULL DEFAULT 0;
ALTER TABLE rooms ADD COLUMN spectate_channel_id TEXT;
ALTER TABLE rooms ADD COLUMN spectate_message_id TEXT;
ALTER TABLE rooms ADD COLUMN spectate_view TEXT;
-- A watchers' post that stood (3) moves its ids to its own columns and the table post is done; one that was removed (4) is done.
UPDATE rooms SET spectate_state = 1, spectate_view = 'playing', spectate_channel_id = post_channel_id, spectate_message_id = post_message_id, post_channel_id = NULL, post_message_id = NULL, post_state = 2 WHERE post_state = 3;
UPDATE rooms SET spectate_state = 2, post_state = 2 WHERE post_state = 4;
UPDATE rooms SET post_view = 'open' WHERE post_state = 1;
