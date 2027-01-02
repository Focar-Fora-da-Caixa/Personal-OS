ALTER TABLE `agent_tokens` ADD `can_read_journal` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `agent_tokens` ADD `can_finance` boolean DEFAULT false NOT NULL;