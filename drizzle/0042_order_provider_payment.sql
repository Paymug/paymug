ALTER TABLE `orders` ADD `provider_payment_id` text;
--> statement-breakpoint
CREATE INDEX `orders_provider_payment_idx` ON `orders` (`provider_payment_id`);
