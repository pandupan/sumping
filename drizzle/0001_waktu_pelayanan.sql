ALTER TABLE `ticket` ADD `first_called_at` datetime;--> statement-breakpoint
ALTER TABLE `ticket` ADD `serving_at` datetime;--> statement-breakpoint
ALTER TABLE `ticket` ADD `service_seconds` int;
--> statement-breakpoint
UPDATE service SET purposes = JSON_ARRAY_APPEND(purposes, '$', 'Rekomendasi Statistik') WHERE id=1 AND kind='guest' AND JSON_CONTAINS(purposes, JSON_QUOTE('Rekomendasi Statistik'))=0;
--> statement-breakpoint
UPDATE service SET purposes = JSON_ARRAY_APPEND(purposes, '$', 'Perpustakaan Statistik') WHERE id=1 AND kind='guest' AND JSON_CONTAINS(purposes, JSON_QUOTE('Perpustakaan Statistik'))=0;
--> statement-breakpoint
UPDATE service SET purposes = JSON_ARRAY_APPEND(purposes, '$', 'Pengaduan') WHERE id=1 AND kind='guest' AND JSON_CONTAINS(purposes, JSON_QUOTE('Pengaduan'))=0;
