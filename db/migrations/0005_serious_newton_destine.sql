CREATE TABLE `habit_goals` (
	`user_id` varchar(36) NOT NULL,
	`habit_id` varchar(36) NOT NULL,
	`goal_id` varchar(36) NOT NULL,
	CONSTRAINT `habit_goals_user_id_habit_id_goal_id_pk` PRIMARY KEY(`user_id`,`habit_id`,`goal_id`)
);
--> statement-breakpoint
ALTER TABLE `habit_goals` ADD CONSTRAINT `habit_goals_habit_fk` FOREIGN KEY (`user_id`,`habit_id`) REFERENCES `habits`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `habit_goals` ADD CONSTRAINT `habit_goals_goal_fk` FOREIGN KEY (`user_id`,`goal_id`) REFERENCES `goals`(`user_id`,`id`) ON DELETE no action ON UPDATE no action;