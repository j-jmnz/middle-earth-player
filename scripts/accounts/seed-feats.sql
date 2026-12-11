-- Seeds one account with some completed feats and printed achievements (not all), to try feat sharing and /feats (docs/discord-issues.md, The /feats command).
-- The ids are held to the share lists by scripts/accounts/seed-feats.test.ts. Feats stay on the account (the server only adds them); the next upload from the app replaces the printed set.
-- Replace YOUR_DISCORD_USER_ID (Discord: right-click your name, Copy User ID), then from accounts/: npx wrangler d1 execute ringsplayer-accounts --env production --remote --file ../scripts/accounts/seed-feats.sql
-- (the test database: ringsplayer-accounts-test, no --env). It needs migrations 0005 to 0007.
-- Times are ms since 1970, spread over November 2026.

-- Feats: 4 earned over many games, 4 earned in one game.
INSERT OR IGNORE INTO feats (account_id, feat_id, earned_at)
SELECT i.account_id, f.id, f.at FROM identities i,
  (SELECT 'many-paths' AS id, 1793750400000 AS at
   UNION ALL SELECT 'the-free-peoples', 1794096000000
   UNION ALL SELECT 'orc-slayer', 1794614400000
   UNION ALL SELECT 'spider-slayer', 1795219200000
   UNION ALL SELECT 'the-tale-begins', 1793664000000
   UNION ALL SELECT 'lone-wanderer', 1794268800000
   UNION ALL SELECT 'shield-wall', 1795046400000
   UNION ALL SELECT 'none-shall-fall', 1795737600000) f
WHERE i.provider = 'discord' AND i.provider_id = 'YOUR_DISCORD_USER_ID';

-- Printed achievements: 3 of Ered Mithrin, 3 of Dream-chaser.
INSERT OR IGNORE INTO printed_ticks (account_id, printed_id, ticked_at)
SELECT i.account_id, p.id, p.at FROM identities i,
  (SELECT 'ered-mithrin.see-no-evil' AS id, 1793836800000 AS at
   UNION ALL SELECT 'ered-mithrin.three-armies', 1794441600000
   UNION ALL SELECT 'ered-mithrin.off-the-map', 1795132800000
   UNION ALL SELECT 'dream-chaser.seasick', 1794009600000
   UNION ALL SELECT 'dream-chaser.come-sail-away', 1794873600000
   UNION ALL SELECT 'dream-chaser.message-in-a-bottle', 1795651200000) p
WHERE i.provider = 'discord' AND i.provider_id = 'YOUR_DISCORD_USER_ID';

-- Check what the account holds now.
SELECT 'feat' AS kind, feat_id AS id FROM feats WHERE account_id = (SELECT account_id FROM identities WHERE provider = 'discord' AND provider_id = 'YOUR_DISCORD_USER_ID')
UNION ALL
SELECT 'printed', printed_id FROM printed_ticks WHERE account_id = (SELECT account_id FROM identities WHERE provider = 'discord' AND provider_id = 'YOUR_DISCORD_USER_ID');
