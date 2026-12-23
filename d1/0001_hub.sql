CREATE TABLE IF NOT EXISTS `hub_players` (
	`id` text PRIMARY KEY NOT NULL,
	`preferences` text NOT NULL
);

CREATE TABLE IF NOT EXISTS `hub_rooms` (
	`id` text PRIMARY KEY NOT NULL,
	`data` text NOT NULL,
	`created` integer NOT NULL,
	`expires` integer NOT NULL,
	`version` integer DEFAULT 0 NOT NULL
);

CREATE INDEX IF NOT EXISTS hub_expiry ON hub_rooms(expires);
