CREATE TABLE `partner_visit` (
	`id` int AUTO_INCREMENT NOT NULL,
	`request_key` varchar(36) NOT NULL,
	`partner_id` int NOT NULL,
	`name` varchar(100) NOT NULL,
	`service_name` varchar(80) NOT NULL,
	`purpose` varchar(50) NOT NULL,
	`photo` varchar(50) NOT NULL,
	`created_at` datetime NOT NULL,
	CONSTRAINT `partner_visit_id` PRIMARY KEY(`id`),
	CONSTRAINT `partner_visit_request_key_unique` UNIQUE(`request_key`)
);
--> statement-breakpoint
CREATE INDEX `partner_visit_created_at` ON `partner_visit` (`created_at`);