CREATE TABLE `journal_entries` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`date` date NOT NULL,
	`title` varchar(240) NOT NULL DEFAULT '',
	`body` mediumtext NOT NULL,
	`kind` enum('journal','note','reflection','learning','gratitude','observation') NOT NULL DEFAULT 'journal',
	`area_id` varchar(36),
	`archived_at` datetime(3),
	`version` int NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `journal_entries_id` PRIMARY KEY(`id`),
	CONSTRAINT `journal_owner_id_uq` UNIQUE(`user_id`,`id`),
	CONSTRAINT `journal_version_positive` CHECK(`journal_entries`.`version` > 0)
);
--> statement-breakpoint
CREATE TABLE `journal_goals` (
	`user_id` varchar(36) NOT NULL,
	`entry_id` varchar(36) NOT NULL,
	`goal_id` varchar(36) NOT NULL,
	CONSTRAINT `journal_goals_user_id_entry_id_goal_id_pk` PRIMARY KEY(`user_id`,`entry_id`,`goal_id`)
);
--> statement-breakpoint
CREATE TABLE `journal_projects` (
	`user_id` varchar(36) NOT NULL,
	`entry_id` varchar(36) NOT NULL,
	`project_id` varchar(36) NOT NULL,
	CONSTRAINT `journal_projects_user_id_entry_id_project_id_pk` PRIMARY KEY(`user_id`,`entry_id`,`project_id`)
);
--> statement-breakpoint
CREATE TABLE `journal_reviews` (
	`user_id` varchar(36) NOT NULL,
	`entry_id` varchar(36) NOT NULL,
	`review_id` varchar(36) NOT NULL,
	CONSTRAINT `journal_reviews_user_id_entry_id_review_id_pk` PRIMARY KEY(`user_id`,`entry_id`,`review_id`)
);
--> statement-breakpoint
ALTER TABLE `journal_entries` ADD CONSTRAINT `journal_entries_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `journal_entries` ADD CONSTRAINT `journal_area_fk` FOREIGN KEY (`user_id`,`area_id`) REFERENCES `areas`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `journal_goals` ADD CONSTRAINT `journal_goal_entry_fk` FOREIGN KEY (`user_id`,`entry_id`) REFERENCES `journal_entries`(`user_id`,`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `journal_goals` ADD CONSTRAINT `journal_goal_target_fk` FOREIGN KEY (`user_id`,`goal_id`) REFERENCES `goals`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `journal_projects` ADD CONSTRAINT `journal_project_entry_fk` FOREIGN KEY (`user_id`,`entry_id`) REFERENCES `journal_entries`(`user_id`,`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `journal_projects` ADD CONSTRAINT `journal_project_target_fk` FOREIGN KEY (`user_id`,`project_id`) REFERENCES `projects`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `journal_reviews` ADD CONSTRAINT `journal_review_entry_fk` FOREIGN KEY (`user_id`,`entry_id`) REFERENCES `journal_entries`(`user_id`,`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `journal_reviews` ADD CONSTRAINT `journal_review_target_fk` FOREIGN KEY (`user_id`,`review_id`) REFERENCES `reviews`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `journal_owner_date_idx` ON `journal_entries` (`user_id`,`date`);