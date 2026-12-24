CREATE TABLE `browser_shortcut_folders` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`name` varchar(120) NOT NULL,
	`version` int NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `browser_shortcut_folders_id` PRIMARY KEY(`id`),
	CONSTRAINT `browser_folder_owner_id_uq` UNIQUE(`user_id`,`id`),
	CONSTRAINT `browser_folder_version_positive` CHECK(`browser_shortcut_folders`.`version` > 0)
);
--> statement-breakpoint
CREATE TABLE `browser_shortcuts` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`folder_id` varchar(36),
	`title` varchar(120) NOT NULL,
	`url` varchar(2048) NOT NULL,
	`version` int NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `browser_shortcuts_id` PRIMARY KEY(`id`),
	CONSTRAINT `browser_shortcut_version_positive` CHECK(`browser_shortcuts`.`version` > 0)
);
--> statement-breakpoint
ALTER TABLE `extension_authorizations` ADD `manage_shortcuts` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `extension_sessions` ADD `manage_shortcuts` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `browser_shortcut_folders` ADD CONSTRAINT `browser_shortcut_folders_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `browser_shortcuts` ADD CONSTRAINT `browser_shortcuts_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `browser_shortcuts` ADD CONSTRAINT `browser_shortcut_owned_folder_fk` FOREIGN KEY (`user_id`,`folder_id`) REFERENCES `browser_shortcut_folders`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `browser_shortcut_owner_idx` ON `browser_shortcuts` (`user_id`);