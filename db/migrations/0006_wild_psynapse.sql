ALTER TABLE `habit_schedules` MODIFY COLUMN `frequency` enum('daily','weekdays','weekly','monthly') NOT NULL;--> statement-breakpoint
ALTER TABLE `habit_schedules` ADD `week_starts_on` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `habit_schedules` ADD CONSTRAINT `habit_schedule_week_start_range` CHECK (`habit_schedules`.`week_starts_on` BETWEEN 0 AND 6);