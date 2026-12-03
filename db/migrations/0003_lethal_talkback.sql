CREATE TABLE `goals` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`area_id` varchar(36) NOT NULL,
	`title` varchar(240) NOT NULL,
	`description` text,
	`horizon_months` int NOT NULL DEFAULT 6,
	`due_date` date,
	`status` enum('planned','active','paused','completed','canceled') NOT NULL DEFAULT 'planned',
	`manual_progress` int NOT NULL DEFAULT 0,
	`archived_at` datetime(3),
	`version` int NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `goals_id` PRIMARY KEY(`id`),
	CONSTRAINT `goals_owner_id_uq` UNIQUE(`user_id`,`id`),
	CONSTRAINT `goals_progress_range` CHECK(`goals`.`manual_progress` BETWEEN 0 AND 100),
	CONSTRAINT `goals_horizon_positive` CHECK(`goals`.`horizon_months` > 0)
);
--> statement-breakpoint
CREATE TABLE `project_goals` (
	`user_id` varchar(36) NOT NULL,
	`project_id` varchar(36) NOT NULL,
	`goal_id` varchar(36) NOT NULL,
	CONSTRAINT `project_goals_user_id_project_id_goal_id_pk` PRIMARY KEY(`user_id`,`project_id`,`goal_id`)
);
--> statement-breakpoint
CREATE TABLE `projects` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`area_id` varchar(36) NOT NULL,
	`title` varchar(240) NOT NULL,
	`description` text,
	`start_date` date,
	`due_date` date,
	`status` enum('not_started','planned','in_progress','paused','completed') NOT NULL DEFAULT 'not_started',
	`archived_at` datetime(3),
	`version` int NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `projects_id` PRIMARY KEY(`id`),
	CONSTRAINT `projects_owner_id_uq` UNIQUE(`user_id`,`id`),
	CONSTRAINT `project_date_order` CHECK(`projects`.`start_date` IS NULL OR `projects`.`due_date` IS NULL OR `projects`.`start_date` <= `projects`.`due_date`)
);
--> statement-breakpoint
CREATE TABLE `task_goals` (
	`user_id` varchar(36) NOT NULL,
	`task_id` varchar(36) NOT NULL,
	`goal_id` varchar(36) NOT NULL,
	CONSTRAINT `task_goals_user_id_task_id_goal_id_pk` PRIMARY KEY(`user_id`,`task_id`,`goal_id`)
);
--> statement-breakpoint
CREATE TABLE `weekly_plans` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`starts_on` date NOT NULL,
	`ends_on` date NOT NULL,
	`week_starts_on` int NOT NULL,
	`notes` text,
	`version` int NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `weekly_plans_id` PRIMARY KEY(`id`),
	CONSTRAINT `weekly_owner_start_uq` UNIQUE(`user_id`,`starts_on`),
	CONSTRAINT `weekly_owner_id_uq` UNIQUE(`user_id`,`id`),
	CONSTRAINT `weekly_seven_days` CHECK(DATEDIFF(`weekly_plans`.`ends_on`, `weekly_plans`.`starts_on`) = 6),
	CONSTRAINT `weekly_start_range` CHECK(`weekly_plans`.`week_starts_on` BETWEEN 0 AND 6)
);
--> statement-breakpoint
CREATE TABLE `weekly_priorities` (
	`user_id` varchar(36) NOT NULL,
	`plan_id` varchar(36) NOT NULL,
	`task_id` varchar(36) NOT NULL,
	`slot` int NOT NULL,
	CONSTRAINT `weekly_priorities_user_id_plan_id_slot_pk` PRIMARY KEY(`user_id`,`plan_id`,`slot`),
	CONSTRAINT `weekly_task_uq` UNIQUE(`user_id`,`plan_id`,`task_id`),
	CONSTRAINT `weekly_slot_range` CHECK(`weekly_priorities`.`slot` BETWEEN 1 AND 3)
);
--> statement-breakpoint
ALTER TABLE `tasks` ADD `area_id` varchar(36);--> statement-breakpoint
ALTER TABLE `tasks` ADD `project_id` varchar(36);--> statement-breakpoint
ALTER TABLE `goals` ADD CONSTRAINT `goals_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `goals` ADD CONSTRAINT `goals_area_fk` FOREIGN KEY (`user_id`,`area_id`) REFERENCES `areas`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `project_goals` ADD CONSTRAINT `project_goals_project_fk` FOREIGN KEY (`user_id`,`project_id`) REFERENCES `projects`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `project_goals` ADD CONSTRAINT `project_goals_goal_fk` FOREIGN KEY (`user_id`,`goal_id`) REFERENCES `goals`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `projects` ADD CONSTRAINT `projects_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `projects` ADD CONSTRAINT `projects_area_fk` FOREIGN KEY (`user_id`,`area_id`) REFERENCES `areas`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `task_goals` ADD CONSTRAINT `task_goals_task_fk` FOREIGN KEY (`user_id`,`task_id`) REFERENCES `tasks`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `task_goals` ADD CONSTRAINT `task_goals_goal_fk` FOREIGN KEY (`user_id`,`goal_id`) REFERENCES `goals`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `weekly_plans` ADD CONSTRAINT `weekly_plans_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `weekly_priorities` ADD CONSTRAINT `weekly_priorities_plan_fk` FOREIGN KEY (`user_id`,`plan_id`) REFERENCES `weekly_plans`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `weekly_priorities` ADD CONSTRAINT `weekly_priorities_task_fk` FOREIGN KEY (`user_id`,`task_id`) REFERENCES `tasks`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tasks` ADD CONSTRAINT `tasks_area_fk` FOREIGN KEY (`user_id`,`area_id`) REFERENCES `areas`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tasks` ADD CONSTRAINT `tasks_project_fk` FOREIGN KEY (`user_id`,`project_id`) REFERENCES `projects`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;