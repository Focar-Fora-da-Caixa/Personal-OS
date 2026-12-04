CREATE TABLE `finance_accounts` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`name` varchar(120) NOT NULL,
	`kind` enum('checking','cash','savings','investment') NOT NULL,
	`currency` varchar(3) NOT NULL DEFAULT 'BRL',
	`opening_balance_minor` decimal(18,0) NOT NULL,
	`opening_date` date NOT NULL,
	`is_reserve` boolean NOT NULL DEFAULT false,
	`archived_at` datetime(3),
	`version` int NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `finance_accounts_id` PRIMARY KEY(`id`),
	CONSTRAINT `finance_accounts_owner_id_uq` UNIQUE(`user_id`,`id`),
	CONSTRAINT `finance_accounts_brl` CHECK(`finance_accounts`.`currency` = 'BRL')
);
--> statement-breakpoint
CREATE TABLE `finance_categories` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`name` varchar(120) NOT NULL,
	`kind` enum('income','expense') NOT NULL,
	`archived_at` datetime(3),
	`version` int NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `finance_categories_id` PRIMARY KEY(`id`),
	CONSTRAINT `finance_categories_owner_id_uq` UNIQUE(`user_id`,`id`),
	CONSTRAINT `finance_categories_name_uq` UNIQUE(`user_id`,`kind`,`name`)
);
--> statement-breakpoint
CREATE TABLE `finance_events` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`transaction_id` varchar(36) NOT NULL,
	`transaction_version` int NOT NULL,
	`kind` enum('created','updated','void') NOT NULL,
	`snapshot` json NOT NULL,
	`occurred_at` datetime(3) NOT NULL,
	CONSTRAINT `finance_events_id` PRIMARY KEY(`id`),
	CONSTRAINT `finance_events_version_uq` UNIQUE(`user_id`,`transaction_id`,`transaction_version`)
);
--> statement-breakpoint
CREATE TABLE `finance_transactions` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`account_id` varchar(36) NOT NULL,
	`category_id` varchar(36),
	`transfer_id` varchar(36),
	`description` varchar(240) NOT NULL,
	`amount_minor` decimal(18,0) NOT NULL,
	`currency` varchar(3) NOT NULL DEFAULT 'BRL',
	`kind` enum('income','expense','transfer_in','transfer_out') NOT NULL,
	`status` enum('planned','settled','void') NOT NULL,
	`occurred_on` date NOT NULL,
	`settled_on` date,
	`notes` text,
	`version` int NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `finance_transactions_id` PRIMARY KEY(`id`),
	CONSTRAINT `finance_transactions_owner_id_uq` UNIQUE(`user_id`,`id`),
	CONSTRAINT `finance_transfer_leg_uq` UNIQUE(`user_id`,`transfer_id`,`kind`),
	CONSTRAINT `finance_transaction_positive` CHECK(`finance_transactions`.`amount_minor` > 0),
	CONSTRAINT `finance_transaction_brl` CHECK(`finance_transactions`.`currency` = 'BRL'),
	CONSTRAINT `finance_transaction_settlement` CHECK((`finance_transactions`.`status` <> 'settled' OR `finance_transactions`.`settled_on` IS NOT NULL) AND (`finance_transactions`.`status` <> 'planned' OR `finance_transactions`.`settled_on` IS NULL)),
	CONSTRAINT `finance_transaction_shape` CHECK(((`finance_transactions`.`kind` IN ('income','expense')) AND `finance_transactions`.`transfer_id` IS NULL AND `finance_transactions`.`category_id` IS NOT NULL) OR ((`finance_transactions`.`kind` IN ('transfer_in','transfer_out')) AND `finance_transactions`.`transfer_id` IS NOT NULL AND `finance_transactions`.`category_id` IS NULL AND `finance_transactions`.`status` <> 'planned'))
);
--> statement-breakpoint
CREATE TABLE `finance_transfers` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`from_account_id` varchar(36) NOT NULL,
	`to_account_id` varchar(36) NOT NULL,
	`description` varchar(240) NOT NULL,
	`amount_minor` decimal(18,0) NOT NULL,
	`occurred_on` date NOT NULL,
	`status` enum('settled','void') NOT NULL DEFAULT 'settled',
	`version` int NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `finance_transfers_id` PRIMARY KEY(`id`),
	CONSTRAINT `finance_transfers_owner_id_uq` UNIQUE(`user_id`,`id`),
	CONSTRAINT `finance_transfer_accounts` CHECK(`finance_transfers`.`from_account_id` <> `finance_transfers`.`to_account_id`),
	CONSTRAINT `finance_transfer_amount` CHECK(`finance_transfers`.`amount_minor` > 0)
);
--> statement-breakpoint
ALTER TABLE `finance_accounts` ADD CONSTRAINT `finance_accounts_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `finance_categories` ADD CONSTRAINT `finance_categories_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `finance_events` ADD CONSTRAINT `finance_events_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `finance_events` ADD CONSTRAINT `finance_event_transaction_fk` FOREIGN KEY (`user_id`,`transaction_id`) REFERENCES `finance_transactions`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `finance_transactions` ADD CONSTRAINT `finance_transactions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `finance_transactions` ADD CONSTRAINT `finance_transaction_account_fk` FOREIGN KEY (`user_id`,`account_id`) REFERENCES `finance_accounts`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `finance_transactions` ADD CONSTRAINT `finance_transaction_category_fk` FOREIGN KEY (`user_id`,`category_id`) REFERENCES `finance_categories`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `finance_transactions` ADD CONSTRAINT `finance_transaction_transfer_fk` FOREIGN KEY (`user_id`,`transfer_id`) REFERENCES `finance_transfers`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `finance_transfers` ADD CONSTRAINT `finance_transfers_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `finance_transfers` ADD CONSTRAINT `finance_transfer_from_fk` FOREIGN KEY (`user_id`,`from_account_id`) REFERENCES `finance_accounts`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `finance_transfers` ADD CONSTRAINT `finance_transfer_to_fk` FOREIGN KEY (`user_id`,`to_account_id`) REFERENCES `finance_accounts`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `finance_transactions_period_idx` ON `finance_transactions` (`user_id`,`settled_on`);