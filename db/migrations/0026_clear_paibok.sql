CREATE TABLE `agent_requests` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`token_id` varchar(36) NOT NULL,
	`key_hash` varchar(64) NOT NULL,
	`request_hash` varchar(64) NOT NULL,
	`resource_id` varchar(36) NOT NULL,
	`status` int NOT NULL,
	`expires_at` datetime(3) NOT NULL,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `agent_requests_id` PRIMARY KEY(`id`),
	CONSTRAINT `agent_request_key_uq` UNIQUE(`token_id`,`key_hash`)
);
--> statement-breakpoint
CREATE TABLE `agent_tokens` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`name` varchar(80) NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`hint` varchar(4) NOT NULL,
	`can_write` boolean NOT NULL DEFAULT false,
	`expires_at` datetime(3) NOT NULL,
	`revoked_at` datetime(3),
	`last_used_at` datetime(3),
	`rate_window` int NOT NULL DEFAULT 0,
	`read_count` int NOT NULL DEFAULT 0,
	`write_count` int NOT NULL DEFAULT 0,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `agent_tokens_id` PRIMARY KEY(`id`),
	CONSTRAINT `agent_token_hash_uq` UNIQUE(`token_hash`),
	CONSTRAINT `agent_token_owner_id_uq` UNIQUE(`user_id`,`id`)
);
--> statement-breakpoint
ALTER TABLE `agent_requests` ADD CONSTRAINT `agent_request_token_fk` FOREIGN KEY (`user_id`,`token_id`) REFERENCES `agent_tokens`(`user_id`,`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `agent_tokens` ADD CONSTRAINT `agent_tokens_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `agent_request_expiry_idx` ON `agent_requests` (`expires_at`);