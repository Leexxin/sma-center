ALTER TABLE `agent_reports` ADD `report_key_hash` text;--> statement-breakpoint
ALTER TABLE `agent_reports` ADD `key_revoked` integer DEFAULT false NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `idx_agent_reports_key` ON `agent_reports` (`report_key_hash`);