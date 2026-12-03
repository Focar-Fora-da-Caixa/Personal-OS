CREATE TABLE `daily_plans` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`date` date NOT NULL,
	`timezone` varchar(80) NOT NULL,
	`notes` text,
	`version` int NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `daily_plans_id` PRIMARY KEY(`id`),
	CONSTRAINT `daily_owner_date_uq` UNIQUE(`user_id`,`date`),
	CONSTRAINT `daily_owner_id_uq` UNIQUE(`user_id`,`id`)
);
--> statement-breakpoint
CREATE TABLE `daily_priorities` (
	`user_id` varchar(36) NOT NULL,
	`plan_id` varchar(36) NOT NULL,
	`task_id` varchar(36) NOT NULL,
	`slot` int NOT NULL,
	CONSTRAINT `daily_priorities_user_id_plan_id_slot_pk` PRIMARY KEY(`user_id`,`plan_id`,`slot`),
	CONSTRAINT `daily_task_uq` UNIQUE(`user_id`,`plan_id`,`task_id`),
	CONSTRAINT `daily_slot_range` CHECK(`daily_priorities`.`slot` BETWEEN 0 AND 3)
);
--> statement-breakpoint
CREATE TABLE `habit_logs` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`habit_id` varchar(36) NOT NULL,
	`schedule_id` varchar(36) NOT NULL,
	`date` date NOT NULL,
	`quantity` decimal(18,6) NOT NULL,
	`state` enum('partial','completed','skipped') NOT NULL,
	`version` int NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `habit_logs_id` PRIMARY KEY(`id`),
	CONSTRAINT `habit_log_day_uq` UNIQUE(`user_id`,`habit_id`,`date`),
	CONSTRAINT `habit_quantity_nonnegative` CHECK(`habit_logs`.`quantity` >= 0)
);
--> statement-breakpoint
CREATE TABLE `habit_schedules` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`habit_id` varchar(36) NOT NULL,
	`effective_from` date NOT NULL,
	`effective_until` date,
	`frequency` enum('daily','weekdays') NOT NULL,
	`weekdays` json NOT NULL,
	`timezone` varchar(80) NOT NULL,
	`target` decimal(18,6) NOT NULL,
	`unit` varchar(40) NOT NULL,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `habit_schedules_id` PRIMARY KEY(`id`),
	CONSTRAINT `schedule_owner_habit_id_uq` UNIQUE(`user_id`,`habit_id`,`id`),
	CONSTRAINT `schedule_start_uq` UNIQUE(`user_id`,`habit_id`,`effective_from`),
	CONSTRAINT `habit_target_positive` CHECK(`habit_schedules`.`target` > 0),
	CONSTRAINT `schedule_date_order` CHECK(`habit_schedules`.`effective_until` IS NULL OR `habit_schedules`.`effective_until` >= `habit_schedules`.`effective_from`)
);
--> statement-breakpoint
CREATE TABLE `habits` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`area_id` varchar(36) NOT NULL,
	`name` varchar(240) NOT NULL,
	`started_on` date NOT NULL,
	`archived_at` datetime(3),
	`version` int NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `habits_id` PRIMARY KEY(`id`),
	CONSTRAINT `habits_owner_id_uq` UNIQUE(`user_id`,`id`)
);
--> statement-breakpoint
CREATE TABLE `task_events` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`task_id` varchar(36) NOT NULL,
	`kind` varchar(30) NOT NULL,
	`details` json NOT NULL,
	`recorded_at` datetime(3) NOT NULL,
	CONSTRAINT `task_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `tasks` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`title` varchar(240) NOT NULL,
	`description` text,
	`status` enum('inbox','todo','in_progress','done','canceled') NOT NULL DEFAULT 'inbox',
	`scheduled_date` date,
	`completed_at` datetime(3),
	`archived_at` datetime(3),
	`version` int NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `tasks_id` PRIMARY KEY(`id`),
	CONSTRAINT `tasks_owner_id_uq` UNIQUE(`user_id`,`id`),
	CONSTRAINT `tasks_completion` CHECK((`tasks`.`status` = 'done' AND `tasks`.`completed_at` IS NOT NULL) OR (`tasks`.`status` <> 'done' AND `tasks`.`completed_at` IS NULL)),
	CONSTRAINT `tasks_version_positive` CHECK(`tasks`.`version` > 0)
);
--> statement-breakpoint
ALTER TABLE `daily_plans` ADD CONSTRAINT `daily_plans_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `daily_priorities` ADD CONSTRAINT `daily_priorities_user_id_plan_id_daily_plans_user_id_id_fk` FOREIGN KEY (`user_id`,`plan_id`) REFERENCES `daily_plans`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `daily_priorities` ADD CONSTRAINT `daily_priorities_user_id_task_id_tasks_user_id_id_fk` FOREIGN KEY (`user_id`,`task_id`) REFERENCES `tasks`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `habit_logs` ADD CONSTRAINT `habit_logs_schedule_fk` FOREIGN KEY (`user_id`,`habit_id`,`schedule_id`) REFERENCES `habit_schedules`(`user_id`,`habit_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `habit_schedules` ADD CONSTRAINT `schedules_habit_fk` FOREIGN KEY (`user_id`,`habit_id`) REFERENCES `habits`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `habits` ADD CONSTRAINT `habits_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `habits` ADD CONSTRAINT `habits_user_id_area_id_areas_user_id_id_fk` FOREIGN KEY (`user_id`,`area_id`) REFERENCES `areas`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `task_events` ADD CONSTRAINT `task_events_user_id_task_id_tasks_user_id_id_fk` FOREIGN KEY (`user_id`,`task_id`) REFERENCES `tasks`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `tasks` ADD CONSTRAINT `tasks_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `task_events_owner_idx` ON `task_events` (`user_id`,`task_id`);--> statement-breakpoint
CREATE INDEX `tasks_day_idx` ON `tasks` (`user_id`,`scheduled_date`);