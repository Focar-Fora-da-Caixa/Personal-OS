CREATE TABLE `skill_goals` (
	`user_id` varchar(36) NOT NULL,
	`skill_id` varchar(36) NOT NULL,
	`goal_id` varchar(36) NOT NULL,
	CONSTRAINT `skill_goals_user_id_skill_id_goal_id_pk` PRIMARY KEY(`user_id`,`skill_id`,`goal_id`)
);
--> statement-breakpoint
CREATE TABLE `skill_habits` (
	`user_id` varchar(36) NOT NULL,
	`skill_id` varchar(36) NOT NULL,
	`habit_id` varchar(36) NOT NULL,
	CONSTRAINT `skill_habits_user_id_skill_id_habit_id_pk` PRIMARY KEY(`user_id`,`skill_id`,`habit_id`)
);
--> statement-breakpoint
CREATE TABLE `skill_projects` (
	`user_id` varchar(36) NOT NULL,
	`skill_id` varchar(36) NOT NULL,
	`project_id` varchar(36) NOT NULL,
	CONSTRAINT `skill_projects_user_id_skill_id_project_id_pk` PRIMARY KEY(`user_id`,`skill_id`,`project_id`)
);
--> statement-breakpoint
CREATE TABLE `skill_resources` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`skill_id` varchar(36) NOT NULL,
	`label` varchar(240) NOT NULL,
	`url` varchar(2048) NOT NULL,
	`version` int NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `skill_resources_id` PRIMARY KEY(`id`),
	CONSTRAINT `skill_resource_owner_id_uq` UNIQUE(`user_id`,`id`)
);
--> statement-breakpoint
CREATE TABLE `skills` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`area_id` varchar(36) NOT NULL,
	`name` varchar(240) NOT NULL,
	`objective` mediumtext NOT NULL,
	`current_level` varchar(240) NOT NULL,
	`desired_level` varchar(240) NOT NULL,
	`study_plan` mediumtext NOT NULL,
	`manual_progress` int NOT NULL DEFAULT 0,
	`archived_at` datetime(3),
	`version` int NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `skills_id` PRIMARY KEY(`id`),
	CONSTRAINT `skills_owner_id_uq` UNIQUE(`user_id`,`id`),
	CONSTRAINT `skill_progress_range` CHECK(`skills`.`manual_progress` BETWEEN 0 AND 100),
	CONSTRAINT `skill_version_positive` CHECK(`skills`.`version` > 0)
);
--> statement-breakpoint
CREATE TABLE `study_sessions` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`skill_id` varchar(36) NOT NULL,
	`date` date NOT NULL,
	`duration_minutes` int NOT NULL,
	`notes` mediumtext NOT NULL,
	`learning` mediumtext NOT NULL,
	`version` int NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `study_sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `study_owner_id_uq` UNIQUE(`user_id`,`id`),
	CONSTRAINT `study_duration_range` CHECK(`study_sessions`.`duration_minutes` BETWEEN 1 AND 1440),
	CONSTRAINT `study_version_positive` CHECK(`study_sessions`.`version` > 0)
);
--> statement-breakpoint
ALTER TABLE `skill_goals` ADD CONSTRAINT `skill_goal_skill_fk` FOREIGN KEY (`user_id`,`skill_id`) REFERENCES `skills`(`user_id`,`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `skill_goals` ADD CONSTRAINT `skill_goal_target_fk` FOREIGN KEY (`user_id`,`goal_id`) REFERENCES `goals`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `skill_habits` ADD CONSTRAINT `skill_habit_skill_fk` FOREIGN KEY (`user_id`,`skill_id`) REFERENCES `skills`(`user_id`,`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `skill_habits` ADD CONSTRAINT `skill_habit_target_fk` FOREIGN KEY (`user_id`,`habit_id`) REFERENCES `habits`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `skill_projects` ADD CONSTRAINT `skill_project_skill_fk` FOREIGN KEY (`user_id`,`skill_id`) REFERENCES `skills`(`user_id`,`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `skill_projects` ADD CONSTRAINT `skill_project_target_fk` FOREIGN KEY (`user_id`,`project_id`) REFERENCES `projects`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `skill_resources` ADD CONSTRAINT `resource_skill_fk` FOREIGN KEY (`user_id`,`skill_id`) REFERENCES `skills`(`user_id`,`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `skills` ADD CONSTRAINT `skills_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `skills` ADD CONSTRAINT `skills_area_fk` FOREIGN KEY (`user_id`,`area_id`) REFERENCES `areas`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `study_sessions` ADD CONSTRAINT `study_skill_fk` FOREIGN KEY (`user_id`,`skill_id`) REFERENCES `skills`(`user_id`,`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `study_owner_skill_date_idx` ON `study_sessions` (`user_id`,`skill_id`,`date`);