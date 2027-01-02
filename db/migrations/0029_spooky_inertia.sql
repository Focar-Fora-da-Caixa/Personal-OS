CREATE TABLE `reminder_deliveries` (
	`device_id` varchar(36) NOT NULL,
	`message_key` varchar(64) NOT NULL,
	`attempted_at` datetime(3) NOT NULL,
	CONSTRAINT `reminder_deliveries_device_id_message_key_pk` PRIMARY KEY(`device_id`,`message_key`)
);
--> statement-breakpoint
CREATE TABLE `reminder_devices` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`endpoint_hash` varchar(64) NOT NULL,
	`subscription` text NOT NULL,
	`label` varchar(80) NOT NULL,
	`guide` boolean NOT NULL DEFAULT true,
	`tasks` boolean NOT NULL DEFAULT false,
	`habits` boolean NOT NULL DEFAULT false,
	`version` int NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `reminder_devices_id` PRIMARY KEY(`id`),
	CONSTRAINT `reminder_endpoint_uq` UNIQUE(`endpoint_hash`)
);
--> statement-breakpoint
ALTER TABLE `reminder_deliveries` ADD CONSTRAINT `reminder_deliveries_device_id_reminder_devices_id_fk` FOREIGN KEY (`device_id`) REFERENCES `reminder_devices`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `reminder_devices` ADD CONSTRAINT `reminder_devices_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `reminder_attempt_idx` ON `reminder_deliveries` (`attempted_at`);--> statement-breakpoint
CREATE INDEX `reminder_owner_idx` ON `reminder_devices` (`user_id`);