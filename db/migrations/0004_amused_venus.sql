CREATE TABLE `habit_pauses` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`habit_id` varchar(36) NOT NULL,
	`starts_on` date NOT NULL,
	`ends_on` date,
	`reason` varchar(500),
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `habit_pauses_id` PRIMARY KEY(`id`),
	CONSTRAINT `habit_pause_date_order` CHECK(`habit_pauses`.`ends_on` IS NULL OR `habit_pauses`.`ends_on` >= `habit_pauses`.`starts_on`)
);
--> statement-breakpoint
CREATE TABLE `task_recurrence_rules` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`title` varchar(240) NOT NULL,
	`description` text,
	`area_id` varchar(36),
	`project_id` varchar(36),
	`frequency` enum('daily','weekdays','monthly') NOT NULL,
	`interval_count` int NOT NULL DEFAULT 1,
	`weekdays` json NOT NULL,
	`month_day` int NOT NULL DEFAULT 1,
	`starts_on` date NOT NULL,
	`ends_on` date,
	`next_generation_on` date NOT NULL,
	`timezone` varchar(80) NOT NULL,
	`week_starts_on` int NOT NULL DEFAULT 1,
	`active` boolean NOT NULL DEFAULT true,
	`version` int NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `task_recurrence_rules_id` PRIMARY KEY(`id`),
	CONSTRAINT `recurrence_owner_id_uq` UNIQUE(`user_id`,`id`),
	CONSTRAINT `recurrence_interval_positive` CHECK(`task_recurrence_rules`.`interval_count` BETWEEN 1 AND 365),
	CONSTRAINT `recurrence_month_day_range` CHECK(`task_recurrence_rules`.`month_day` BETWEEN 1 AND 31),
	CONSTRAINT `recurrence_date_order` CHECK(`task_recurrence_rules`.`ends_on` IS NULL OR `task_recurrence_rules`.`ends_on` >= `task_recurrence_rules`.`starts_on`)
);
--> statement-breakpoint
ALTER TABLE `tasks` ADD `recurrence_rule_id` varchar(36);--> statement-breakpoint
ALTER TABLE `tasks` ADD `occurrence_date` date;--> statement-breakpoint
ALTER TABLE `tasks` ADD CONSTRAINT `tasks_recurrence_date_uq` UNIQUE(`user_id`,`recurrence_rule_id`,`occurrence_date`);--> statement-breakpoint
ALTER TABLE `habit_pauses` ADD CONSTRAINT `habit_pauses_habit_fk` FOREIGN KEY (`user_id`,`habit_id`) REFERENCES `habits`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `task_recurrence_rules` ADD CONSTRAINT `task_recurrence_rules_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `task_recurrence_rules` ADD CONSTRAINT `recurrence_area_fk` FOREIGN KEY (`user_id`,`area_id`) REFERENCES `areas`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `task_recurrence_rules` ADD CONSTRAINT `recurrence_project_fk` FOREIGN KEY (`user_id`,`project_id`) REFERENCES `projects`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `habit_pauses_owner_idx` ON `habit_pauses` (`user_id`,`habit_id`);--> statement-breakpoint
ALTER TABLE `tasks` ADD CONSTRAINT `tasks_occurrence_pair` CHECK ((`tasks`.`recurrence_rule_id` IS NULL AND `tasks`.`occurrence_date` IS NULL) OR (`tasks`.`recurrence_rule_id` IS NOT NULL AND `tasks`.`occurrence_date` IS NOT NULL));--> statement-breakpoint
ALTER TABLE `tasks` ADD CONSTRAINT `tasks_recurrence_fk` FOREIGN KEY (`user_id`,`recurrence_rule_id`) REFERENCES `task_recurrence_rules`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;