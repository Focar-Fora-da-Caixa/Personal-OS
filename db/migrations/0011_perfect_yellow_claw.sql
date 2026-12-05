CREATE TABLE `finance_budgets` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`month` date NOT NULL,
	`category_id` varchar(36) NOT NULL,
	`amount_minor` decimal(18,0) NOT NULL,
	`active` boolean NOT NULL DEFAULT true,
	`version` int NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `finance_budgets_id` PRIMARY KEY(`id`),
	CONSTRAINT `finance_budget_category_month_uq` UNIQUE(`user_id`,`month`,`category_id`),
	CONSTRAINT `finance_budget_nonnegative` CHECK(`finance_budgets`.`amount_minor` >= 0),
	CONSTRAINT `finance_budget_month_start` CHECK(DAYOFMONTH(`finance_budgets`.`month`) = 1)
);
--> statement-breakpoint
CREATE TABLE `finance_recurrence_rules` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`account_id` varchar(36) NOT NULL,
	`category_id` varchar(36) NOT NULL,
	`description` varchar(240) NOT NULL,
	`notes` text,
	`amount_minor` decimal(18,0) NOT NULL,
	`kind` enum('income','expense') NOT NULL,
	`frequency` enum('daily','weekdays','monthly') NOT NULL,
	`interval` int NOT NULL DEFAULT 1,
	`weekdays` json NOT NULL,
	`month_day` int NOT NULL,
	`week_starts_on` int NOT NULL,
	`starts_on` date NOT NULL,
	`ends_on` date,
	`next_generation_on` date NOT NULL,
	`active` boolean NOT NULL DEFAULT true,
	`version` int NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `finance_recurrence_rules_id` PRIMARY KEY(`id`),
	CONSTRAINT `finance_recurrence_owner_id_uq` UNIQUE(`user_id`,`id`),
	CONSTRAINT `finance_recurrence_amount` CHECK(`finance_recurrence_rules`.`amount_minor` > 0),
	CONSTRAINT `finance_recurrence_interval` CHECK(`finance_recurrence_rules`.`interval` BETWEEN 1 AND 365),
	CONSTRAINT `finance_recurrence_month_day` CHECK(`finance_recurrence_rules`.`month_day` BETWEEN 1 AND 31),
	CONSTRAINT `finance_recurrence_week_start` CHECK(`finance_recurrence_rules`.`week_starts_on` BETWEEN 0 AND 6)
);
--> statement-breakpoint
ALTER TABLE `finance_transactions` ADD `recurrence_rule_id` varchar(36);--> statement-breakpoint
ALTER TABLE `finance_transactions` ADD `recurrence_date` date;--> statement-breakpoint
ALTER TABLE `finance_transactions` ADD CONSTRAINT `finance_recurrence_occurrence_uq` UNIQUE(`user_id`,`recurrence_rule_id`,`recurrence_date`);--> statement-breakpoint
ALTER TABLE `finance_budgets` ADD CONSTRAINT `finance_budgets_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `finance_budgets` ADD CONSTRAINT `finance_budget_category_fk` FOREIGN KEY (`user_id`,`category_id`) REFERENCES `finance_categories`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `finance_recurrence_rules` ADD CONSTRAINT `finance_recurrence_rules_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `finance_recurrence_rules` ADD CONSTRAINT `finance_recurrence_account_fk` FOREIGN KEY (`user_id`,`account_id`) REFERENCES `finance_accounts`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `finance_recurrence_rules` ADD CONSTRAINT `finance_recurrence_category_fk` FOREIGN KEY (`user_id`,`category_id`) REFERENCES `finance_categories`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `finance_transactions` ADD CONSTRAINT `finance_transaction_recurrence_pair` CHECK ((`finance_transactions`.`recurrence_rule_id` IS NULL AND `finance_transactions`.`recurrence_date` IS NULL) OR (`finance_transactions`.`recurrence_rule_id` IS NOT NULL AND `finance_transactions`.`recurrence_date` IS NOT NULL AND `finance_transactions`.`transfer_id` IS NULL));--> statement-breakpoint
ALTER TABLE `finance_transactions` ADD CONSTRAINT `finance_transaction_recurrence_fk` FOREIGN KEY (`user_id`,`recurrence_rule_id`) REFERENCES `finance_recurrence_rules`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;