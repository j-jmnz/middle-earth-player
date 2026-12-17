ALTER TABLE `runs` ADD `report_key` text;--> statement-breakpoint
UPDATE `runs` SET `report_key` = lower(hex(randomblob(16)));
