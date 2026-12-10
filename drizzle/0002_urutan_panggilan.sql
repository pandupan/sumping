ALTER TABLE `ticket` ADD `call_order` int;--> statement-breakpoint
CREATE INDEX `ticket_day_call` ON `ticket` (`day`,`call_order`);