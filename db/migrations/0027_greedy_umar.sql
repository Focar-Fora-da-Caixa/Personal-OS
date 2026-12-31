CREATE TABLE `sync_observations` (
	`user_id` varchar(36) NOT NULL,
	`source` enum('google','icloud','sheets','drive') NOT NULL,
	`connection_version` int NOT NULL,
	`status` enum('ok','partial','error') NOT NULL,
	`checked_at` datetime(3) NOT NULL,
	CONSTRAINT `sync_observations_user_id_source_pk` PRIMARY KEY(`user_id`,`source`)
);
--> statement-breakpoint
ALTER TABLE `sync_observations` ADD CONSTRAINT `sync_observations_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;