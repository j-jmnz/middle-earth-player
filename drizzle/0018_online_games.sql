CREATE TABLE `online_games` (
	`room_code` text PRIMARY KEY NOT NULL,
	`scenario_id` text NOT NULL,
	`my_seat` integer NOT NULL,
	`other_public_id` text,
	`other_name` text,
	`copy` text NOT NULL,
	`state` text NOT NULL,
	`my_turn` integer,
	`updated_at` integer NOT NULL
);
