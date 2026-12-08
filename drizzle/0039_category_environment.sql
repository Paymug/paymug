ALTER TABLE `product_categories` ADD `environment` text DEFAULT 'live' NOT NULL;
--> statement-breakpoint
DROP INDEX `product_categories_store_slug_idx`;
--> statement-breakpoint
CREATE UNIQUE INDEX `product_categories_store_slug_idx` ON `product_categories` (`store_id`,`environment`,`slug`);
--> statement-breakpoint
INSERT INTO `product_categories` (`id`,`user_id`,`store_id`,`environment`,`name`,`slug`,`description`,`sort_order`,`visible_on_storefront`,`created_at`,`updated_at`)
SELECT 'sandbox-' || `id`,`user_id`,`store_id`,'sandbox',`name`,`slug`,`description`,`sort_order`,`visible_on_storefront`,`created_at`,`updated_at`
FROM `product_categories` WHERE `environment` = 'live';
--> statement-breakpoint
UPDATE `product_category_products` SET `category_id` = 'sandbox-' || `category_id`
WHERE `product_id` IN (SELECT `id` FROM `products` WHERE `environment` = 'sandbox');
--> statement-breakpoint
UPDATE `products` SET `category_id` = 'sandbox-' || `category_id`
WHERE `environment` = 'sandbox' AND `category_id` IS NOT NULL;
