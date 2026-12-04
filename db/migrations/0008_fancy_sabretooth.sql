CREATE TABLE `google_calendar_selections` (
	`connection_id` varchar(36) NOT NULL,
	`calendar_key` varchar(64) NOT NULL,
	`calendar_id` varchar(1024) NOT NULL,
	`title` varchar(240) NOT NULL,
	`color` varchar(7),
	CONSTRAINT `google_calendar_selections_connection_id_calendar_key_pk` PRIMARY KEY(`connection_id`,`calendar_key`)
);
--> statement-breakpoint
CREATE TABLE `google_connections` (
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
	CONSTRAINT `google_connections_id` PRIMARY KEY(`id`),
	CONSTRAINT `google_connection_owner_uq` UNIQUE(`user_id`)
);
--> statement-breakpoint
CREATE TABLE `google_oauth_states` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`state_hash` varchar(64) NOT NULL,
	`session_hash` varchar(64) NOT NULL,
	`payload` text NOT NULL,
	`expires_at` datetime(3) NOT NULL,
	CONSTRAINT `google_oauth_states_id` PRIMARY KEY(`id`),
	CONSTRAINT `google_oauth_state_uq` UNIQUE(`state_hash`)
);
--> statement-breakpoint
ALTER TABLE `google_calendar_selections` ADD CONSTRAINT `calendar_selection_connection_fk` FOREIGN KEY (`connection_id`) REFERENCES `google_connections`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `google_connections` ADD CONSTRAINT `google_connections_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `google_oauth_states` ADD CONSTRAINT `google_oauth_states_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `google_oauth_owner_idx` ON `google_oauth_states` (`user_id`);