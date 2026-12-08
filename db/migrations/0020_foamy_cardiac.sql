ALTER TABLE `tasks` ADD `scheduled_time` varchar(5);--> statement-breakpoint
ALTER TABLE `tasks` ADD `duration_minutes` int;--> statement-breakpoint
ALTER TABLE `tasks` ADD CONSTRAINT `tasks_clock_format` CHECK (`tasks`.`scheduled_time` IS NULL OR `tasks`.`scheduled_time` REGEXP '^([01][0-9]|2[0-3]):[0-5][0-9]$');--> statement-breakpoint
ALTER TABLE `tasks` ADD CONSTRAINT `tasks_duration_range` CHECK (`tasks`.`duration_minutes` IS NULL OR `tasks`.`duration_minutes` BETWEEN 1 AND 1440);--> statement-breakpoint
ALTER TABLE `tasks` ADD CONSTRAINT `tasks_clock_requires_period` CHECK (`tasks`.`scheduled_time` IS NULL OR (`tasks`.`scheduled_date` IS NOT NULL AND `tasks`.`duration_minutes` IS NOT NULL));