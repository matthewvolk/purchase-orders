import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

export const stores = sqliteTable("stores", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  hash: text("hash").unique().notNull(),
  accessToken: text("access_token").notNull(),
  scope: text("scope").notNull(),
  isInstalled: integer("is_installed").notNull().default(1),

  // Configurable settings (admin UI)
  enablePoFileUpload: integer("enable_po_file_upload").notNull().default(1),
  requirePoNumber: integer("require_po_number").notNull().default(0),
  requirePoFile: integer("require_po_file").notNull().default(0),
  poFormMessage: text("po_form_message").notNull().default(""),
  defaultOrderStatusId: integer("default_order_status_id").notNull().default(7),
  paymentMethodOverrideSelector: text("payment_method_override_selector")
    .notNull()
    .default("radio-instore"),

  // BigCommerce script UUIDs
  settingsScriptUuid: text("settings_script_uuid"),
  checkoutScriptUuid: text("checkout_script_uuid"),
  confirmScriptUuid: text("confirm_script_uuid"),

  // Box.com OAuth tokens
  boxAccessToken: text("box_access_token"),
  boxRefreshToken: text("box_refresh_token"),
  boxAccessTokenTtlMs: integer("box_access_token_ttl_ms"),
  boxAcquiredAtMs: text("box_acquired_at_ms"),
  boxFolderId: text("box_folder_id"),

  // Timestamps
  createdAt: text("created_at")
    .notNull()
    .default(sql`(datetime('now'))`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(datetime('now'))`),
});

export type Store = typeof stores.$inferSelect;
