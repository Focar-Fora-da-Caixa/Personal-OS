CREATE TABLE `review_events` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`review_id` varchar(36) NOT NULL,
	`kind` enum('completed','reopened') NOT NULL,
	`review_version` int NOT NULL,
	`template_version` int NOT NULL,
	`answers` json,
	`metrics_snapshot` json,
	`occurred_at` datetime(3) NOT NULL,
	CONSTRAINT `review_events_id` PRIMARY KEY(`id`),
	CONSTRAINT `review_events_version_uq` UNIQUE(`user_id`,`review_id`,`review_version`),
	CONSTRAINT `review_events_completed_snapshot` CHECK(`review_events`.`kind` <> 'completed' OR (`review_events`.`answers` IS NOT NULL AND `review_events`.`metrics_snapshot` IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE `reviews` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`type` enum('daily','weekly','monthly','quarterly','annual') NOT NULL,
	`starts_on` date NOT NULL,
	`ends_on` date NOT NULL,
	`weekly_plan_id` varchar(36),
	`timezone` varchar(80) NOT NULL,
	`template_version` int NOT NULL DEFAULT 1,
	`answers` json NOT NULL,
	`metrics_snapshot` json,
	`state` enum('draft','completed') NOT NULL DEFAULT 'draft',
	`completed_at` datetime(3),
	`version` int NOT NULL DEFAULT 1,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `reviews_id` PRIMARY KEY(`id`),
	CONSTRAINT `reviews_owner_id_uq` UNIQUE(`user_id`,`id`),
	CONSTRAINT `reviews_period_uq` UNIQUE(`user_id`,`type`,`starts_on`),
	CONSTRAINT `reviews_date_order` CHECK(`reviews`.`ends_on` >= `reviews`.`starts_on`),
	CONSTRAINT `reviews_week_length` CHECK(`reviews`.`type` <> 'weekly' OR DATEDIFF(`reviews`.`ends_on`, `reviews`.`starts_on`) = 6),
	CONSTRAINT `reviews_completed_state` CHECK((`reviews`.`state` = 'completed' AND `reviews`.`completed_at` IS NOT NULL AND `reviews`.`metrics_snapshot` IS NOT NULL) OR (`reviews`.`state` = 'draft' AND `reviews`.`completed_at` IS NULL)),
	CONSTRAINT `reviews_positive_versions` CHECK(`reviews`.`version` > 0 AND `reviews`.`template_version` > 0)
);
--> statement-breakpoint
ALTER TABLE `review_events` ADD CONSTRAINT `review_events_review_fk` FOREIGN KEY (`user_id`,`review_id`) REFERENCES `reviews`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `reviews` ADD CONSTRAINT `reviews_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `reviews` ADD CONSTRAINT `reviews_weekly_plan_fk` FOREIGN KEY (`user_id`,`weekly_plan_id`) REFERENCES `weekly_plans`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;