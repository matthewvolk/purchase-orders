CREATE TABLE `stores` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`hash` text NOT NULL,
	`access_token` text NOT NULL,
	`scope` text NOT NULL,
	`is_installed` integer DEFAULT 1 NOT NULL,
	`enable_po_file_upload` integer DEFAULT 1 NOT NULL,
	`require_po_number` integer DEFAULT 0 NOT NULL,
	`require_po_file` integer DEFAULT 0 NOT NULL,
	`po_form_message` text DEFAULT '' NOT NULL,
	`default_order_status_id` integer DEFAULT 7 NOT NULL,
	`payment_method_override_selector` text DEFAULT 'radio-instore' NOT NULL,
	`settings_script_uuid` text,
	`checkout_script_uuid` text,
	`confirm_script_uuid` text,
	`box_access_token` text,
	`box_refresh_token` text,
	`box_access_token_ttl_ms` integer,
	`box_acquired_at_ms` text,
	`box_folder_id` text,
	`created_at` text DEFAULT (datetime('now')) NOT NULL,
	`updated_at` text DEFAULT (datetime('now')) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `stores_hash_unique` ON `stores` (`hash`);