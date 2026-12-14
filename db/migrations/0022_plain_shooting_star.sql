CREATE TABLE `day_flow_templates` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`name` varchar(100) NOT NULL DEFAULT 'Meu roteiro',
	`blocks` json NOT NULL,
	`version` int NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `day_flow_templates_id` PRIMARY KEY(`id`),
	CONSTRAINT `day_template_owner_uq` UNIQUE(`user_id`),
	CONSTRAINT `day_template_version_positive` CHECK(`day_flow_templates`.`version` > 0)
);
--> statement-breakpoint
CREATE TABLE `day_flows` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`date` date NOT NULL,
	`blocks` json NOT NULL,
	`version` int NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `day_flows_id` PRIMARY KEY(`id`),
	CONSTRAINT `day_flow_owner_date_uq` UNIQUE(`user_id`,`date`),
	CONSTRAINT `day_flow_version_positive` CHECK(`day_flows`.`version` > 0)
);
--> statement-breakpoint
CREATE TABLE `identity_goals` (
	`user_id` varchar(36) NOT NULL,
	`trait_id` varchar(36) NOT NULL,
	`goal_id` varchar(36) NOT NULL,
	CONSTRAINT `identity_goals_user_id_trait_id_goal_id_pk` PRIMARY KEY(`user_id`,`trait_id`,`goal_id`)
);
--> statement-breakpoint
CREATE TABLE `identity_habits` (
	`user_id` varchar(36) NOT NULL,
	`trait_id` varchar(36) NOT NULL,
	`habit_id` varchar(36) NOT NULL,
	CONSTRAINT `identity_habits_user_id_trait_id_habit_id_pk` PRIMARY KEY(`user_id`,`trait_id`,`habit_id`)
);
--> statement-breakpoint
CREATE TABLE `identity_traits` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`name` varchar(100) NOT NULL,
	`practice` text NOT NULL,
	`value_id` varchar(36),
	`version` int NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `identity_traits_id` PRIMARY KEY(`id`),
	CONSTRAINT `identity_owner_id_uq` UNIQUE(`user_id`,`id`),
	CONSTRAINT `identity_version_positive` CHECK(`identity_traits`.`version` > 0)
);
--> statement-breakpoint
ALTER TABLE `day_flow_templates` ADD CONSTRAINT `day_flow_templates_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `day_flows` ADD CONSTRAINT `day_flows_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `identity_goals` ADD CONSTRAINT `identity_goals_trait_fk` FOREIGN KEY (`user_id`,`trait_id`) REFERENCES `identity_traits`(`user_id`,`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `identity_goals` ADD CONSTRAINT `identity_goals_goal_fk` FOREIGN KEY (`user_id`,`goal_id`) REFERENCES `goals`(`user_id`,`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `identity_habits` ADD CONSTRAINT `identity_habits_trait_fk` FOREIGN KEY (`user_id`,`trait_id`) REFERENCES `identity_traits`(`user_id`,`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `identity_habits` ADD CONSTRAINT `identity_habits_habit_fk` FOREIGN KEY (`user_id`,`habit_id`) REFERENCES `habits`(`user_id`,`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `identity_traits` ADD CONSTRAINT `identity_traits_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `identity_traits` ADD CONSTRAINT `identity_value_fk` FOREIGN KEY (`user_id`,`value_id`) REFERENCES `personal_values`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;