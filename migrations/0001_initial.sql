CREATE TABLE stores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  hash TEXT UNIQUE NOT NULL,
  access_token TEXT NOT NULL,
  scope TEXT NOT NULL,
  is_installed INTEGER NOT NULL DEFAULT 1,

  -- Configurable settings (admin UI)
  enable_po_file_upload INTEGER NOT NULL DEFAULT 1,
  require_po_number INTEGER NOT NULL DEFAULT 0,
  require_po_file INTEGER NOT NULL DEFAULT 0,
  po_form_message TEXT NOT NULL DEFAULT '',
  default_order_status_id INTEGER NOT NULL DEFAULT 7,
  payment_method_override_selector TEXT NOT NULL DEFAULT 'radio-instore',

  -- BigCommerce script UUIDs
  settings_script_uuid TEXT,
  checkout_script_uuid TEXT,
  confirm_script_uuid TEXT,

  -- Box.com OAuth tokens
  box_access_token TEXT,
  box_refresh_token TEXT,
  box_access_token_ttl_ms INTEGER,
  box_acquired_at_ms TEXT,
  box_folder_id TEXT,

  -- Timestamps
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
