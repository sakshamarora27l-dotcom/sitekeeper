CREATE TABLE `build_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`status` text NOT NULL,
	`data` text NOT NULL,
	`source` text NOT NULL,
	`lease` text,
	`created` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `build_runs_owner` ON `build_runs` (`owner`);--> statement-breakpoint
CREATE INDEX `build_runs_status_created` ON `build_runs` (`status`,`created`);