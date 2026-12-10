CREATE TABLE `officer_assignment` (
	`service_id` int NOT NULL,
	`purpose` varchar(50) NOT NULL,
	`officer_id` int NOT NULL,
	CONSTRAINT `officer_assignment_service_id_purpose_pk` PRIMARY KEY(`service_id`,`purpose`)
);
--> statement-breakpoint
CREATE TABLE `officer` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(100) NOT NULL,
	`portrait` mediumtext,
	CONSTRAINT `officer_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `ticket` ADD `officer_id` int;--> statement-breakpoint
ALTER TABLE `officer_assignment` ADD CONSTRAINT `officer_assignment_service_id_service_id_fk` FOREIGN KEY (`service_id`) REFERENCES `service`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `officer_assignment` ADD CONSTRAINT `officer_assignment_officer_id_officer_id_fk` FOREIGN KEY (`officer_id`) REFERENCES `officer`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ticket` ADD CONSTRAINT `ticket_officer_id_officer_id_fk` FOREIGN KEY (`officer_id`) REFERENCES `officer`(`id`) ON DELETE no action ON UPDATE no action;