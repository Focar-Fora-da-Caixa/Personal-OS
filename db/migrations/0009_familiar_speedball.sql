CREATE TABLE `icloud_calendar_selections` (
	`connection_id` varchar(36) NOT NULL,
	`calendar_key` varchar(64) NOT NULL,
	`calendar_id` varchar(1024) NOT NULL,
	`title` varchar(240) NOT NULL,
	`color` varchar(7),
	CONSTRAINT `icloud_calendar_selections_connection_id_calendar_key_pk` PRIMARY KEY(`connection_id`,`calendar_key`)
);
--> statement-breakpoint
CREATE TABLE `icloud_connections` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`email` varchar(255),
	`state` enum('active','needs_reauth','disconnected') NOT NULL DEFAULT 'disconnected',
	`generation` int NOT NULL DEFAULT 0,
	`version` int NOT NULL DEFAULT 0,
	`credentials` text,
	`attempted_at` datetime(3),
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `icloud_connections_id` PRIMARY KEY(`id`),
	CONSTRAINT `icloud_connection_owner_uq` UNIQUE(`user_id`)
);
--> statement-breakpoint
ALTER TABLE `icloud_calendar_selections` ADD CONSTRAINT `icloud_selection_connection_fk` FOREIGN KEY (`connection_id`) REFERENCES `icloud_connections`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `icloud_connections` ADD CONSTRAINT `icloud_connections_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;