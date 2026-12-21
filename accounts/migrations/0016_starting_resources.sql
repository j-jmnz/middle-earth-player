-- The Starting resources house rule at an online table (docs/architecture.md, Accounts, Online tables; docs/brief.md, Core round). `rooms.starting_resources` is the resources each hero starts with when the
-- table deals a number its difficulty does not print: 1 to 3, and null for a table as printed, which is every row written before this column. The room server writes it with the row; the lobby, the public list, the
-- invite preview and the player's own list read it, and only for an app that asked for it (`resources=1`).
ALTER TABLE rooms ADD COLUMN starting_resources INTEGER CHECK (starting_resources IS NULL OR starting_resources BETWEEN 1 AND 3);
