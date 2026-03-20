/**
 * One-time migration script: reads CSV exports from old Neon DB and inserts into D1.
 *
 * Usage:
 *   1. Ensure D1 migration has been applied: `wrangler d1 migrations apply purchase-orders`
 *   2. Run: `npx tsx scripts/migrate-data.ts`
 *
 * This script uses `wrangler d1 execute` to insert data into the remote D1 database.
 */
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { resolve } from "node:path";

const CSV_PATH = resolve(
  process.env.HOME || "~",
  "Downloads/BcStore.csv"
);

function parseCSV(content: string): Record<string, string>[] {
  const lines = content.trim().split("\n");
  const headers = lines[0]
    .split(",")
    .map((h) => h.replace(/"/g, "").trim());
  const rows: Record<string, string>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values: string[] = [];
    let current = "";
    let inQuotes = false;

    for (const char of lines[i]) {
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === "," && !inQuotes) {
        values.push(current.trim());
        current = "";
      } else {
        current += char;
      }
    }
    values.push(current.trim());

    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = values[idx] || "";
    });
    rows.push(row);
  }

  return rows;
}

const csv = readFileSync(CSV_PATH, "utf-8");
const stores = parseCSV(csv);

for (const store of stores) {
  const sql = `INSERT OR REPLACE INTO stores (
    hash, access_token, scope, is_installed,
    enable_po_file_upload, require_po_number, require_po_file,
    po_form_message, default_order_status_id, payment_method_override_selector,
    settings_script_uuid, checkout_script_uuid, confirm_script_uuid,
    box_access_token, box_refresh_token, box_access_token_ttl_ms,
    box_acquired_at_ms, box_folder_id
  ) VALUES (
    '${store.hash}',
    '${store.accessToken}',
    '${store.scope}',
    ${store.isInstalled === "true" ? 1 : 0},
    ${store.enablePoFileUpload === "true" ? 1 : 0},
    ${store.requirePoNumber === "true" ? 1 : 0},
    ${store.requirePoFile === "true" ? 1 : 0},
    '${store.poFormMessage.replace(/'/g, "''")}',
    ${parseInt(store.defaultOrderStatusId) || 7},
    '${store.paymentMethodOverrideSelector}',
    '${store.settingsScriptUuid}',
    '${store.checkoutScriptUuid}',
    '${store.confirmScriptUuid}',
    '${store.boxAccessToken}',
    '${store.boxRefreshToken}',
    ${parseInt(store.boxAccessTokenTTLMS) || "NULL"},
    '${store.boxAcquiredAtMS}',
    '${store.boxFolderId}'
  );`;

  console.log(`Migrating store: ${store.hash}`);
  execSync(
    `wrangler d1 execute purchase-orders --command="${sql.replace(/\n/g, " ")}"`,
    { stdio: "inherit" }
  );
}

console.log("Migration complete. Verify with:");
console.log(
  '  wrangler d1 execute purchase-orders --command="SELECT * FROM stores"'
);
