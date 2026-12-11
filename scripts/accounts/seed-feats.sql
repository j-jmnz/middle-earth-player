-- Seeds one account with some completed feats and printed achievements (not all), to try feat sharing and /feats (docs/discord-issues.md, The /feats command).
-- The ids are held to the share lists by scripts/accounts/seed-feats.test.ts. Feats stay on the account (the server only adds them); the next upload from the app replaces the printed set.
-- Replace YOUR_DISCORD_USER_ID (Discord: right-click your name, Copy User ID), then from accounts/: npx wrangler d1 execute ringsplayer-accounts --env production --remote --file ../scripts/accounts/seed-feats.sql
-- (the test database: ringsplayer-accounts-test, no --env). It needs migrations 0005 to 0007.
-- Times are ms since 1970, spread over November 2026.
-- One INSERT for each row and no UNION: D1 refuses a compound SELECT of more than a few terms ("too many terms in compound SELECT").

-- Feats: 4 earned over many games, 4 earned in one game.
INSERT OR IGNORE INTO feats (account_id, feat_id, earned_at) SELECT account_id, 'many-paths', 1793750400000 FROM identities WHERE provider = 'discord' AND provider_id = 'YOUR_DISCORD_USER_ID';
INSERT OR IGNORE INTO feats (account_id, feat_id, earned_at) SELECT account_id, 'the-free-peoples', 1794096000000 FROM identities WHERE provider = 'discord' AND provider_id = 'YOUR_DISCORD_USER_ID';
INSERT OR IGNORE INTO feats (account_id, feat_id, earned_at) SELECT account_id, 'orc-slayer', 1794614400000 FROM identities WHERE provider = 'discord' AND provider_id = 'YOUR_DISCORD_USER_ID';
INSERT OR IGNORE INTO feats (account_id, feat_id, earned_at) SELECT account_id, 'spider-slayer', 1795219200000 FROM identities WHERE provider = 'discord' AND provider_id = 'YOUR_DISCORD_USER_ID';
INSERT OR IGNORE INTO feats (account_id, feat_id, earned_at) SELECT account_id, 'the-tale-begins', 1793664000000 FROM identities WHERE provider = 'discord' AND provider_id = 'YOUR_DISCORD_USER_ID';
INSERT OR IGNORE INTO feats (account_id, feat_id, earned_at) SELECT account_id, 'lone-wanderer', 1794268800000 FROM identities WHERE provider = 'discord' AND provider_id = 'YOUR_DISCORD_USER_ID';
INSERT OR IGNORE INTO feats (account_id, feat_id, earned_at) SELECT account_id, 'shield-wall', 1795046400000 FROM identities WHERE provider = 'discord' AND provider_id = 'YOUR_DISCORD_USER_ID';
INSERT OR IGNORE INTO feats (account_id, feat_id, earned_at) SELECT account_id, 'none-shall-fall', 1795737600000 FROM identities WHERE provider = 'discord' AND provider_id = 'YOUR_DISCORD_USER_ID';

-- Printed achievements: 3 of Ered Mithrin, 3 of Dream-chaser.
INSERT OR IGNORE INTO printed_ticks (account_id, printed_id, ticked_at) SELECT account_id, 'ered-mithrin.see-no-evil', 1793836800000 FROM identities WHERE provider = 'discord' AND provider_id = 'YOUR_DISCORD_USER_ID';
INSERT OR IGNORE INTO printed_ticks (account_id, printed_id, ticked_at) SELECT account_id, 'ered-mithrin.three-armies', 1794441600000 FROM identities WHERE provider = 'discord' AND provider_id = 'YOUR_DISCORD_USER_ID';
INSERT OR IGNORE INTO printed_ticks (account_id, printed_id, ticked_at) SELECT account_id, 'ered-mithrin.off-the-map', 1795132800000 FROM identities WHERE provider = 'discord' AND provider_id = 'YOUR_DISCORD_USER_ID';
INSERT OR IGNORE INTO printed_ticks (account_id, printed_id, ticked_at) SELECT account_id, 'dream-chaser.seasick', 1794009600000 FROM identities WHERE provider = 'discord' AND provider_id = 'YOUR_DISCORD_USER_ID';
INSERT OR IGNORE INTO printed_ticks (account_id, printed_id, ticked_at) SELECT account_id, 'dream-chaser.come-sail-away', 1794873600000 FROM identities WHERE provider = 'discord' AND provider_id = 'YOUR_DISCORD_USER_ID';
INSERT OR IGNORE INTO printed_ticks (account_id, printed_id, ticked_at) SELECT account_id, 'dream-chaser.message-in-a-bottle', 1795651200000 FROM identities WHERE provider = 'discord' AND provider_id = 'YOUR_DISCORD_USER_ID';

-- Check what the account holds now.
SELECT feat_id FROM feats WHERE account_id = (SELECT account_id FROM identities WHERE provider = 'discord' AND provider_id = 'YOUR_DISCORD_USER_ID');
SELECT printed_id FROM printed_ticks WHERE account_id = (SELECT account_id FROM identities WHERE provider = 'discord' AND provider_id = 'YOUR_DISCORD_USER_ID');
