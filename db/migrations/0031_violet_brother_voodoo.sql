CREATE TABLE `agent_audit` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`connection` varchar(80) NOT NULL,
	`operation` varchar(120) NOT NULL,
	`resource_id` varchar(36) NOT NULL,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `agent_audit_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `agent_audit` ADD CONSTRAINT `agent_audit_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `agent_audit_owner_idx` ON `agent_audit` (`user_id`,`created_at`);