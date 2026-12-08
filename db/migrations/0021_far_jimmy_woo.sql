CREATE TABLE `goal_progress_events` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`goal_id` varchar(36) NOT NULL,
	`kind` enum('configured','updated') NOT NULL,
	`previous_snapshot` json,
	`snapshot` json NOT NULL,
	`source_version` int NOT NULL,
	`occurred_at` datetime(3) NOT NULL,
	CONSTRAINT `goal_progress_events_id` PRIMARY KEY(`id`),
	CONSTRAINT `goal_progress_version_uq` UNIQUE(`user_id`,`goal_id`,`source_version`),
	CONSTRAINT `goal_progress_version_positive` CHECK(`goal_progress_events`.`source_version` > 0)
);
--> statement-breakpoint
ALTER TABLE `goals` ADD `measurement_type` enum('manual','quantity','money') DEFAULT 'manual' NOT NULL;--> statement-breakpoint
ALTER TABLE `goals` ADD `baseline_value` decimal(18,6);--> statement-breakpoint
ALTER TABLE `goals` ADD `target_value` decimal(18,6);--> statement-breakpoint
ALTER TABLE `goals` ADD `current_value` decimal(18,6);--> statement-breakpoint
ALTER TABLE `goals` ADD `measurement_unit` varchar(40);--> statement-breakpoint
ALTER TABLE `goal_progress_events` ADD CONSTRAINT `goal_progress_events_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `goal_progress_events` ADD CONSTRAINT `goal_progress_goal_fk` FOREIGN KEY (`user_id`,`goal_id`) REFERENCES `goals`(`user_id`,`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `goals` ADD CONSTRAINT `goals_measurement_valid` CHECK ((`goals`.`measurement_type` = 'manual' AND `goals`.`baseline_value` IS NULL AND `goals`.`target_value` IS NULL AND `goals`.`current_value` IS NULL AND `goals`.`measurement_unit` IS NULL) OR (`goals`.`measurement_type` <> 'manual' AND `goals`.`baseline_value` IS NOT NULL AND `goals`.`target_value` IS NOT NULL AND `goals`.`current_value` IS NOT NULL AND `goals`.`baseline_value` >= 0 AND `goals`.`target_value` >= 0 AND `goals`.`current_value` >= 0 AND `goals`.`baseline_value` <> `goals`.`target_value` AND `goals`.`measurement_unit` IS NOT NULL AND CHAR_LENGTH(TRIM(`goals`.`measurement_unit`)) > 0 AND (`goals`.`measurement_type` <> 'money' OR (`goals`.`measurement_unit` = 'BRL' AND MOD(`goals`.`baseline_value`, 0.01) = 0 AND MOD(`goals`.`target_value`, 0.01) = 0 AND MOD(`goals`.`current_value`, 0.01) = 0))));