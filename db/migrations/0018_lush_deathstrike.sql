CREATE TABLE `drive_groups` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`name` varchar(120) NOT NULL,
	`sort_order` int NOT NULL DEFAULT 0,
	`version` int NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `drive_groups_id` PRIMARY KEY(`id`),
	CONSTRAINT `drive_group_owner_id_uq` UNIQUE(`user_id`,`id`)
);
--> statement-breakpoint
CREATE TABLE `drive_projects` (
	`user_id` varchar(36) NOT NULL,
	`shortcut_id` varchar(36) NOT NULL,
	`project_id` varchar(36) NOT NULL,
	CONSTRAINT `drive_projects_user_id_shortcut_id_project_id_pk` PRIMARY KEY(`user_id`,`shortcut_id`,`project_id`)
);
--> statement-breakpoint
CREATE TABLE `drive_shortcuts` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`file_id` varchar(200) NOT NULL,
	`resource_key` varchar(200),
	`original_name` varchar(240) NOT NULL,
	`mime_type` varchar(240) NOT NULL,
	`label` varchar(240) NOT NULL,
	`group_id` varchar(36),
	`icon` varchar(30) NOT NULL DEFAULT 'file',
	`color` varchar(30) NOT NULL DEFAULT 'blue',
	`favorite` boolean NOT NULL DEFAULT false,
	`show_on_home` boolean NOT NULL DEFAULT false,
	`sort_order` int NOT NULL DEFAULT 0,
	`last_opened_at` datetime(3),
	`modified_time` datetime(3),
	`verified_at` datetime(3) NOT NULL,
	`version` int NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `drive_shortcuts_id` PRIMARY KEY(`id`),
	CONSTRAINT `drive_shortcut_owner_id_uq` UNIQUE(`user_id`,`id`),
	CONSTRAINT `drive_shortcut_owner_file_uq` UNIQUE(`user_id`,`file_id`)
);
--> statement-breakpoint
CREATE TABLE `drive_skills` (
	`user_id` varchar(36) NOT NULL,
	`shortcut_id` varchar(36) NOT NULL,
	`skill_id` varchar(36) NOT NULL,
	CONSTRAINT `drive_skills_user_id_shortcut_id_skill_id_pk` PRIMARY KEY(`user_id`,`shortcut_id`,`skill_id`)
);
--> statement-breakpoint
ALTER TABLE `drive_groups` ADD CONSTRAINT `drive_groups_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drive_projects` ADD CONSTRAINT `drive_project_shortcut_fk` FOREIGN KEY (`user_id`,`shortcut_id`) REFERENCES `drive_shortcuts`(`user_id`,`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drive_projects` ADD CONSTRAINT `drive_project_target_fk` FOREIGN KEY (`user_id`,`project_id`) REFERENCES `projects`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drive_shortcuts` ADD CONSTRAINT `drive_shortcuts_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drive_shortcuts` ADD CONSTRAINT `drive_shortcut_group_fk` FOREIGN KEY (`user_id`,`group_id`) REFERENCES `drive_groups`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drive_skills` ADD CONSTRAINT `drive_skill_shortcut_fk` FOREIGN KEY (`user_id`,`shortcut_id`) REFERENCES `drive_shortcuts`(`user_id`,`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `drive_skills` ADD CONSTRAINT `drive_skill_target_fk` FOREIGN KEY (`user_id`,`skill_id`) REFERENCES `skills`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;