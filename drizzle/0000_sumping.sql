CREATE TABLE `auth_account` (
	`id` varchar(64) NOT NULL,
	`account_id` varchar(191) NOT NULL,
	`provider_id` varchar(64) NOT NULL,
	`user_id` varchar(64) NOT NULL,
	`password` text,
	`access_token` text,
	`refresh_token` text,
	`id_token` text,
	`scope` text,
	`access_token_expires_at` datetime(3),
	`refresh_token_expires_at` datetime(3),
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `auth_account_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `complaint` (
	`id` int AUTO_INCREMENT NOT NULL,
	`phone` varchar(20) NOT NULL,
	`email` varchar(75) NOT NULL,
	`detail` text NOT NULL,
	`photo` varchar(50) NOT NULL,
	CONSTRAINT `complaint_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `queue_day` (
	`day` date NOT NULL,
	`last_number` int NOT NULL DEFAULT 0,
	`call_version` int NOT NULL DEFAULT 0,
	CONSTRAINT `queue_day_day` PRIMARY KEY(`day`)
);
--> statement-breakpoint
CREATE TABLE `service` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(80) NOT NULL,
	`kind` enum('guest','partner','complaint') NOT NULL,
	`description` varchar(180) NOT NULL,
	`purposes` json NOT NULL,
	`active` boolean NOT NULL DEFAULT true,
	CONSTRAINT `service_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `auth_session` (
	`id` varchar(64) NOT NULL,
	`token` varchar(191) NOT NULL,
	`user_id` varchar(64) NOT NULL,
	`expires_at` datetime(3) NOT NULL,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	`ip_address` text,
	`user_agent` text,
	CONSTRAINT `auth_session_id` PRIMARY KEY(`id`),
	CONSTRAINT `auth_session_token_unique` UNIQUE(`token`)
);
--> statement-breakpoint
CREATE TABLE `ticket` (
	`id` int AUTO_INCREMENT NOT NULL,
	`request_key` varchar(36) NOT NULL,
	`day` date NOT NULL,
	`number` int NOT NULL,
	`service_id` int NOT NULL,
	`service_name` varchar(80) NOT NULL,
	`kind` enum('guest','partner','complaint') NOT NULL,
	`visit_id` int,
	`name` varchar(100) NOT NULL,
	`purpose` varchar(50) NOT NULL,
	`status` enum('waiting','called','serving','done','skipped') NOT NULL DEFAULT 'waiting',
	`created_at` datetime NOT NULL,
	`called_at` datetime,
	`closed_at` datetime,
	CONSTRAINT `ticket_id` PRIMARY KEY(`id`),
	CONSTRAINT `ticket_request_key_unique` UNIQUE(`request_key`),
	CONSTRAINT `ticket_day_number` UNIQUE(`day`,`number`)
);
--> statement-breakpoint
CREATE TABLE `auth_user` (
	`id` varchar(64) NOT NULL,
	`name` varchar(100) NOT NULL,
	`email` varchar(191) NOT NULL,
	`email_verified` boolean NOT NULL,
	`image` text,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `auth_user_id` PRIMARY KEY(`id`),
	CONSTRAINT `auth_user_email_unique` UNIQUE(`email`)
);
--> statement-breakpoint
CREATE TABLE `auth_verification` (
	`id` varchar(64) NOT NULL,
	`identifier` varchar(191) NOT NULL,
	`value` text NOT NULL,
	`expires_at` datetime(3) NOT NULL,
	`created_at` datetime(3),
	`updated_at` datetime(3),
	CONSTRAINT `auth_verification_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `auth_account` ADD CONSTRAINT `auth_account_user_id_auth_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `auth_user`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `auth_session` ADD CONSTRAINT `auth_session_user_id_auth_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `auth_user`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ticket` ADD CONSTRAINT `ticket_service_id_service_id_fk` FOREIGN KEY (`service_id`) REFERENCES `service`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `ticket_day_status` ON `ticket` (`day`,`status`);