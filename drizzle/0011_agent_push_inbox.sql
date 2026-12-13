CREATE TABLE `agent_reports` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`agent_url` text DEFAULT '' NOT NULL,
	`state` text DEFAULT 'pending' NOT NULL,
	`snapshot` text NOT NULL,
	`last_seen` integer NOT NULL,
	`created_at` integer NOT NULL,
	`resource_id` text,
	FOREIGN KEY (`resource_id`) REFERENCES `resources`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_agent_reports_owner` ON `agent_reports` (`user_id`,`state`);