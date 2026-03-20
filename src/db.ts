export interface Store {
  id: number;
  hash: string;
  access_token: string;
  scope: string;
  is_installed: number;
  enable_po_file_upload: number;
  require_po_number: number;
  require_po_file: number;
  po_form_message: string;
  default_order_status_id: number;
  payment_method_override_selector: string;
  settings_script_uuid: string | null;
  checkout_script_uuid: string | null;
  confirm_script_uuid: string | null;
  box_access_token: string | null;
  box_refresh_token: string | null;
  box_access_token_ttl_ms: number | null;
  box_acquired_at_ms: string | null;
  box_folder_id: string | null;
  created_at: string;
  updated_at: string;
}

export async function getStoreByHash(
  db: D1Database,
  hash: string
): Promise<Store | null> {
  return db
    .prepare("SELECT * FROM stores WHERE hash = ?")
    .bind(hash)
    .first<Store>();
}

export async function upsertStore(
  db: D1Database,
  hash: string,
  accessToken: string,
  scope: string
): Promise<Store> {
  const existing = await getStoreByHash(db, hash);

  if (existing) {
    await db
      .prepare(
        "UPDATE stores SET access_token = ?, scope = ?, is_installed = 1, updated_at = datetime('now') WHERE hash = ?"
      )
      .bind(accessToken, scope, hash)
      .run();
  } else {
    await db
      .prepare(
        "INSERT INTO stores (hash, access_token, scope) VALUES (?, ?, ?)"
      )
      .bind(hash, accessToken, scope)
      .run();
  }

  const store = await getStoreByHash(db, hash);
  if (!store) throw new Error(`Store ${hash} not found after upsert`);
  return store;
}

export async function markUninstalled(
  db: D1Database,
  hash: string
): Promise<void> {
  await db
    .prepare(
      "UPDATE stores SET is_installed = 0, settings_script_uuid = NULL, checkout_script_uuid = NULL, confirm_script_uuid = NULL, updated_at = datetime('now') WHERE hash = ?"
    )
    .bind(hash)
    .run();
}

export async function updateStoreSettings(
  db: D1Database,
  hash: string,
  settings: {
    enable_po_file_upload: number;
    require_po_number: number;
    require_po_file: number;
    po_form_message: string;
    default_order_status_id: number;
    payment_method_override_selector: string;
    box_folder_id: string;
  }
): Promise<void> {
  await db
    .prepare(
      `UPDATE stores SET
        enable_po_file_upload = ?,
        require_po_number = ?,
        require_po_file = ?,
        po_form_message = ?,
        default_order_status_id = ?,
        payment_method_override_selector = ?,
        box_folder_id = ?,
        updated_at = datetime('now')
      WHERE hash = ?`
    )
    .bind(
      settings.enable_po_file_upload,
      settings.require_po_number,
      settings.require_po_file,
      settings.po_form_message,
      settings.default_order_status_id,
      settings.payment_method_override_selector,
      settings.box_folder_id,
      hash
    )
    .run();
}

export async function updateScriptUuids(
  db: D1Database,
  hash: string,
  uuids: {
    settings_script_uuid: string;
    checkout_script_uuid: string;
    confirm_script_uuid: string;
  }
): Promise<void> {
  await db
    .prepare(
      `UPDATE stores SET
        settings_script_uuid = ?,
        checkout_script_uuid = ?,
        confirm_script_uuid = ?,
        updated_at = datetime('now')
      WHERE hash = ?`
    )
    .bind(
      uuids.settings_script_uuid,
      uuids.checkout_script_uuid,
      uuids.confirm_script_uuid,
      hash
    )
    .run();
}

export async function updateBoxTokens(
  db: D1Database,
  hash: string,
  tokens: {
    box_access_token: string;
    box_refresh_token: string;
    box_access_token_ttl_ms: number;
    box_acquired_at_ms: string;
  }
): Promise<void> {
  await db
    .prepare(
      `UPDATE stores SET
        box_access_token = ?,
        box_refresh_token = ?,
        box_access_token_ttl_ms = ?,
        box_acquired_at_ms = ?,
        updated_at = datetime('now')
      WHERE hash = ?`
    )
    .bind(
      tokens.box_access_token,
      tokens.box_refresh_token,
      tokens.box_access_token_ttl_ms,
      tokens.box_acquired_at_ms,
      hash
    )
    .run();
}
