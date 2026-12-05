CREATE TABLE `google_sheet_bindings` (
	`user_id` varchar(36) NOT NULL,
	`spreadsheet_id` varchar(160) NOT NULL,
	`title` varchar(240) NOT NULL,
	`sheet_id` int,
	`sheet_title` varchar(240),
	`export_intent` json,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `google_sheet_bindings_user_id` PRIMARY KEY(`user_id`)
);
--> statement-breakpoint
CREATE TABLE `google_sheets_connections` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`subject` varchar(255),
	`state` enum('active','needs_reauth','disconnected') NOT NULL DEFAULT 'disconnected',
	`generation` int NOT NULL DEFAULT 0,
	`version` int NOT NULL DEFAULT 0,
	`scopes` json NOT NULL,
	`access_token` text,
	`refresh_token` text,
	`expires_at` datetime(3),
	`refresh_expires_at` datetime(3),
	`lease` varchar(36),
	`lease_until` datetime(3),
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `google_sheets_connections_id` PRIMARY KEY(`id`),
	CONSTRAINT `sheets_connection_owner_uq` UNIQUE(`user_id`)
);
--> statement-breakpoint
CREATE TABLE `google_sheets_oauth_states` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`state_hash` varchar(64) NOT NULL,
	`session_hash` varchar(64) NOT NULL,
	`payload` text NOT NULL,
	`expires_at` datetime(3) NOT NULL,
	CONSTRAINT `google_sheets_oauth_states_id` PRIMARY KEY(`id`),
	CONSTRAINT `sheets_oauth_state_uq` UNIQUE(`state_hash`)
);
--> statement-breakpoint
ALTER TABLE `finance_plan_imports` ADD `source` json;--> statement-breakpoint
ALTER TABLE `google_sheet_bindings` ADD CONSTRAINT `google_sheet_bindings_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `google_sheets_connections` ADD CONSTRAINT `google_sheets_connections_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `google_sheets_oauth_states` ADD CONSTRAINT `google_sheets_oauth_states_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `sheets_oauth_owner_idx` ON `google_sheets_oauth_states` (`user_id`);