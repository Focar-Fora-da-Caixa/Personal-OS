CREATE TABLE `extension_authorizations` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`code_hash` varchar(64) NOT NULL,
	`challenge` varchar(43) NOT NULL,
	`expires_at` datetime(3) NOT NULL,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `extension_authorizations_id` PRIMARY KEY(`id`),
	CONSTRAINT `extension_authorization_code_uq` UNIQUE(`code_hash`)
);
--> statement-breakpoint
CREATE TABLE `extension_sessions` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`expires_at` datetime(3) NOT NULL,
	`last_seen_at` datetime(3) NOT NULL,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `extension_sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `extension_session_token_uq` UNIQUE(`token_hash`)
);
--> statement-breakpoint
ALTER TABLE `extension_authorizations` ADD CONSTRAINT `extension_authorizations_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `extension_sessions` ADD CONSTRAINT `extension_sessions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `extension_authorization_owner_idx` ON `extension_authorizations` (`user_id`);--> statement-breakpoint
CREATE INDEX `extension_session_owner_idx` ON `extension_sessions` (`user_id`);