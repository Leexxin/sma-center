CREATE TABLE `agent_update_jobs` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`resource_id` text NOT NULL,
	`package_id` text NOT NULL,
	`state` text NOT NULL,
	`progress` integer DEFAULT 0 NOT NULL,
	`manifest` text NOT NULL,
	`signature` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`started_at` integer,
	`finished_at` integer,
	`lease_expires_at` integer,
	`failure_code` text,
	FOREIGN KEY (`resource_id`) REFERENCES `resources`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`package_id`) REFERENCES `agent_update_packages`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_update_jobs_owner` ON `agent_update_jobs` (`user_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `idx_update_job_active_node` ON `agent_update_jobs` (`resource_id`) WHERE "agent_update_jobs"."state" NOT IN ('succeeded','failed','canceled');--> statement-breakpoint
CREATE TABLE `agent_update_logs` (
	`job_id` text NOT NULL,
	`sequence` integer NOT NULL,
	`created_at` integer NOT NULL,
	`line` text NOT NULL,
	PRIMARY KEY(`job_id`, `sequence`),
	FOREIGN KEY (`job_id`) REFERENCES `agent_update_jobs`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `agent_update_nodes` (
	`resource_id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`report_id` text NOT NULL,
	`worker_version` text NOT NULL,
	`installed_version` text NOT NULL,
	`architecture` text NOT NULL,
	`package_kind` text NOT NULL,
	`last_seen` integer NOT NULL,
	FOREIGN KEY (`resource_id`) REFERENCES `resources`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `agent_update_packages` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`version` text NOT NULL,
	`architecture` text NOT NULL,
	`package_kind` text NOT NULL,
	`size` integer NOT NULL,
	`sha256` text NOT NULL,
	`candidate` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_update_package_digest` ON `agent_update_packages` (`user_id`,`sha256`);--> statement-breakpoint
CREATE TABLE `notification_states` (
	`user_id` text NOT NULL,
	`notification_id` text NOT NULL,
	`read_at` integer,
	`archived_at` integer,
	`starred` integer DEFAULT false NOT NULL,
	PRIMARY KEY(`user_id`, `notification_id`)
);
--> statement-breakpoint
CREATE TABLE `resource_sources` (
	`user_id` text NOT NULL,
	`source_kind` text NOT NULL,
	`source_id` text NOT NULL,
	`resource_id` text,
	`active` integer DEFAULT true NOT NULL,
	`hidden` integer DEFAULT false NOT NULL,
	PRIMARY KEY(`user_id`, `source_kind`, `source_id`),
	FOREIGN KEY (`resource_id`) REFERENCES `resources`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_resource_source_resource` ON `resource_sources` (`resource_id`);