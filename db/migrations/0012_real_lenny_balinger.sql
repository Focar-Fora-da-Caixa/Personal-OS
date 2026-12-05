CREATE TABLE `finance_plan_imports` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`payload` json NOT NULL,
	`status` enum('preview','applied') NOT NULL DEFAULT 'preview',
	`expires_at` datetime(3) NOT NULL,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `finance_plan_imports_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `finance_plan_lines` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`external_key` varchar(80) NOT NULL,
	`name` varchar(120) NOT NULL,
	`group_name` varchar(120) NOT NULL DEFAULT '',
	`kind` enum('income','expense') NOT NULL,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `finance_plan_lines_id` PRIMARY KEY(`id`),
	CONSTRAINT `finance_plan_line_owner_id_uq` UNIQUE(`user_id`,`id`),
	CONSTRAINT `finance_plan_line_key_uq` UNIQUE(`user_id`,`external_key`)
);
--> statement-breakpoint
CREATE TABLE `finance_plan_values` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`line_id` varchar(36) NOT NULL,
	`month` date NOT NULL,
	`amount_minor` decimal(18,0),
	`due_on` date,
	`paid` boolean NOT NULL DEFAULT false,
	`version` int NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `finance_plan_values_id` PRIMARY KEY(`id`),
	CONSTRAINT `finance_plan_value_month_uq` UNIQUE(`user_id`,`line_id`,`month`),
	CONSTRAINT `finance_plan_value_nonnegative` CHECK(`finance_plan_values`.`amount_minor` IS NULL OR `finance_plan_values`.`amount_minor` >= 0),
	CONSTRAINT `finance_plan_value_month_start` CHECK(DAYOFMONTH(`finance_plan_values`.`month`) = 1),
	CONSTRAINT `finance_plan_empty_value` CHECK(`finance_plan_values`.`amount_minor` IS NOT NULL OR (`finance_plan_values`.`due_on` IS NULL AND `finance_plan_values`.`paid` = false))
);
--> statement-breakpoint
ALTER TABLE `finance_plan_imports` ADD CONSTRAINT `finance_plan_imports_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `finance_plan_lines` ADD CONSTRAINT `finance_plan_lines_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `finance_plan_values` ADD CONSTRAINT `finance_plan_values_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `finance_plan_values` ADD CONSTRAINT `finance_plan_value_line_fk` FOREIGN KEY (`user_id`,`line_id`) REFERENCES `finance_plan_lines`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `finance_plan_import_owner_idx` ON `finance_plan_imports` (`user_id`,`expires_at`);