CREATE TABLE `guide_preferences` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`enabled` boolean NOT NULL DEFAULT true,
	`day_time` varchar(5) NOT NULL DEFAULT '07:00',
	`closing_time` varchar(5) NOT NULL DEFAULT '20:00',
	`week_day` int NOT NULL DEFAULT 0,
	`week_time` varchar(5) NOT NULL DEFAULT '18:00',
	`version` int NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `guide_preferences_id` PRIMARY KEY(`id`),
	CONSTRAINT `guide_preferences_owner_uq` UNIQUE(`user_id`),
	CONSTRAINT `guide_preference_version_positive` CHECK(`guide_preferences`.`version` > 0),
	CONSTRAINT `guide_week_day_valid` CHECK(`guide_preferences`.`week_day` BETWEEN 0 AND 6)
);
--> statement-breakpoint
CREATE TABLE `guide_steps` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`kind` enum('day','week','close') NOT NULL,
	`starts_on` date NOT NULL,
	`state` enum('pending','confirmed','skipped','snoozed') NOT NULL,
	`snoozed_until` datetime(3),
	`plan_id` varchar(36),
	`rest` boolean NOT NULL DEFAULT false,
	`version` int NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `guide_steps_id` PRIMARY KEY(`id`),
	CONSTRAINT `guide_step_period_uq` UNIQUE(`user_id`,`kind`,`starts_on`),
	CONSTRAINT `guide_step_version_positive` CHECK(`guide_steps`.`version` > 0)
);
--> statement-breakpoint
ALTER TABLE `guide_preferences` ADD CONSTRAINT `guide_preferences_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `guide_steps` ADD CONSTRAINT `guide_steps_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;