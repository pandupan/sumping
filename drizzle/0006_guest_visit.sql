CREATE TABLE `guest_visit` (
	`id` int AUTO_INCREMENT NOT NULL,
	`created_at` datetime NOT NULL,
	`name` varchar(50) NOT NULL,
	`address` varchar(80) NOT NULL,
	`phone` varchar(20) NOT NULL,
	`email` varchar(50) NOT NULL,
	`occupation` varchar(50) NOT NULL,
	`institution` varchar(50) NOT NULL,
	`purpose` varchar(50) NOT NULL,
	`photo` varchar(50) NOT NULL,
	CONSTRAINT `guest_visit_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `guest_visit_created_at` ON `guest_visit` (`created_at`);