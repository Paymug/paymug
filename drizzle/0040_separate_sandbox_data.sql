ALTER TABLE `api_keys` ADD `environment` text DEFAULT 'live' NOT NULL;
--> statement-breakpoint
ALTER TABLE `visitor_events` ADD `environment` text DEFAULT 'live' NOT NULL;
--> statement-breakpoint
ALTER TABLE `analytics_visitor_identities` ADD `environment` text DEFAULT 'live' NOT NULL;
--> statement-breakpoint
DROP INDEX `analytics_visitor_identities_store_visitor_idx`;
--> statement-breakpoint
CREATE UNIQUE INDEX `analytics_visitor_identities_store_visitor_idx` ON `analytics_visitor_identities` (`store_id`,`environment`,`visitor_id`);
--> statement-breakpoint
ALTER TABLE `customer_accounts` ADD `environment` text DEFAULT 'live' NOT NULL;
--> statement-breakpoint
DROP INDEX `customer_accounts_email_unique`;
--> statement-breakpoint
CREATE UNIQUE INDEX `customer_accounts_email_environment_unique` ON `customer_accounts` (`email`,`environment`);
--> statement-breakpoint
INSERT INTO `customer_accounts` (`id`,`environment`,`email`,`name`,`avatar_image_url`,`password_hash`,`created_at`,`updated_at`)
SELECT 'sandbox-' || `id`,'sandbox',`email`,`name`,`avatar_image_url`,`password_hash`,`created_at`,`updated_at`
FROM `customer_accounts` WHERE `environment` = 'live';
--> statement-breakpoint
ALTER TABLE `customer_email_preferences` ADD `environment` text DEFAULT 'live' NOT NULL;
--> statement-breakpoint
DROP INDEX `customer_email_preferences_store_email_unique`;
--> statement-breakpoint
CREATE UNIQUE INDEX `customer_email_preferences_store_email_unique` ON `customer_email_preferences` (`store_id`,`environment`,`email`);
--> statement-breakpoint
INSERT INTO `customer_email_preferences` (`id`,`environment`,`store_id`,`email`,`marketing_enabled`,`product_updates_enabled`,`affiliate_updates_enabled`,`created_at`,`updated_at`)
SELECT 'sandbox-' || `id`,'sandbox',`store_id`,`email`,`marketing_enabled`,`product_updates_enabled`,`affiliate_updates_enabled`,`created_at`,`updated_at`
FROM `customer_email_preferences` WHERE `environment` = 'live';
--> statement-breakpoint
CREATE TABLE `github_connections_next` (
	`user_id` text NOT NULL,
	`environment` text DEFAULT 'live' NOT NULL,
	`github_user_id` text NOT NULL,
	`login` text NOT NULL,
	`access_token_encrypted` text NOT NULL,
	`scopes` text DEFAULT '' NOT NULL,
	`connected_at` text NOT NULL,
	PRIMARY KEY(`user_id`, `environment`),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `github_connections_next` (`user_id`,`environment`,`github_user_id`,`login`,`access_token_encrypted`,`scopes`,`connected_at`)
SELECT `user_id`,'live',`github_user_id`,`login`,`access_token_encrypted`,`scopes`,`connected_at` FROM `github_connections`
UNION ALL
SELECT `user_id`,'sandbox',`github_user_id`,`login`,`access_token_encrypted`,`scopes`,`connected_at` FROM `github_connections`;
--> statement-breakpoint
DROP TABLE `github_connections`;
--> statement-breakpoint
ALTER TABLE `github_connections_next` RENAME TO `github_connections`;
