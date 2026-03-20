import type { Store } from "../db";

interface OrderStatus {
  id: number;
  name: string;
  custom_label: string;
}

interface SettingsPageData {
  store: Store;
  orderStatuses: OrderStatus[];
  paymentMethods: string[];
  token: string;
  boxOAuthUrl: string;
  saved?: boolean;
  boxConnected?: boolean;
}

export function renderSettingsPage(data: SettingsPageData): string {
  const { store, orderStatuses, paymentMethods, token, boxOAuthUrl, saved, boxConnected } = data;

  const orderStatusOptions = orderStatuses
    .map(
      (s) =>
        `<option value="${s.id}"${s.id === store.default_order_status_id ? " selected" : ""}>${s.custom_label || s.name}</option>`
    )
    .join("\n");

  const paymentMethodOptions = paymentMethods
    .map(
      (code) =>
        `<option value="radio-${code}"${"radio-" + code === store.payment_method_override_selector ? " selected" : ""}>radio-${code}</option>`
    )
    .join("\n");

  const boxConnectedStatus = store.box_access_token
    ? '<span style="color: green; font-weight: bold;">Connected</span>'
    : '<span style="color: #888;">Not connected</span>';

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Purchase Orders Settings</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 24px; background: #f5f5f5; color: #333; }
    h1 { font-size: 22px; margin-bottom: 20px; }
    h2 { font-size: 18px; margin: 28px 0 12px; }
    .card { background: #fff; border: 1px solid #ddd; border-radius: 8px; padding: 20px; margin-bottom: 16px; }
    label { display: block; margin-bottom: 14px; font-weight: 500; }
    label span { display: block; margin-bottom: 4px; }
    input[type="text"], textarea, select { width: 100%; padding: 8px 10px; border: 1px solid #ccc; border-radius: 4px; font-size: 14px; }
    textarea { resize: vertical; min-height: 60px; }
    .checkbox-row { display: flex; align-items: center; gap: 8px; margin-bottom: 14px; }
    .checkbox-row input { width: auto; }
    button[type="submit"] { background: #3b82f6; color: #fff; border: none; padding: 10px 20px; border-radius: 4px; font-size: 14px; cursor: pointer; }
    button[type="submit"]:hover { background: #2563eb; }
    .btn-secondary { background: #6b7280; color: #fff; border: none; padding: 8px 16px; border-radius: 4px; font-size: 14px; cursor: pointer; text-decoration: none; display: inline-block; }
    .btn-secondary:hover { background: #4b5563; }
    .alert { padding: 10px 14px; border-radius: 4px; margin-bottom: 16px; font-size: 14px; }
    .alert-success { background: #d1fae5; color: #065f46; border: 1px solid #a7f3d0; }
    .box-status { margin-bottom: 12px; }
  </style>
</head>
<body>
  <h1>Purchase Orders Settings</h1>

  ${saved ? '<div class="alert alert-success">Settings saved successfully.</div>' : ""}
  ${boxConnected ? '<div class="alert alert-success">Box.com connected successfully.</div>' : ""}

  <form method="POST" action="/admin/settings">
    <input type="hidden" name="token" value="${token}" />

    <div class="card">
      <h2 style="margin-top: 0;">Form Settings</h2>

      <div class="checkbox-row">
        <input type="checkbox" id="enable_po_file_upload" name="enable_po_file_upload" ${store.enable_po_file_upload ? "checked" : ""} />
        <label for="enable_po_file_upload" style="margin: 0; font-weight: normal;">Enable PO File Upload</label>
      </div>

      <div class="checkbox-row">
        <input type="checkbox" id="require_po_number" name="require_po_number" ${store.require_po_number ? "checked" : ""} />
        <label for="require_po_number" style="margin: 0; font-weight: normal;">Require PO Number</label>
      </div>

      <div class="checkbox-row">
        <input type="checkbox" id="require_po_file" name="require_po_file" ${store.require_po_file ? "checked" : ""} ${!store.enable_po_file_upload ? "disabled" : ""} />
        <label for="require_po_file" style="margin: 0; font-weight: normal;">Require PO File</label>
      </div>

      <label>
        <span>PO Form Message</span>
        <textarea name="po_form_message">${escapeHtml(store.po_form_message)}</textarea>
      </label>
    </div>

    <div class="card">
      <h2 style="margin-top: 0;">Order Settings</h2>

      <label>
        <span>Default Order Status</span>
        <select name="default_order_status_id">
          ${orderStatusOptions}
        </select>
      </label>

      <label>
        <span>Payment Method Override Selector</span>
        <select name="payment_method_override_selector">
          ${paymentMethodOptions}
        </select>
      </label>
    </div>

    <div class="card">
      <h2 style="margin-top: 0;">Box.com Integration</h2>
      <div class="box-status">Status: ${boxConnectedStatus}</div>
      <a href="${boxOAuthUrl}" class="btn-secondary" style="margin-bottom: 14px;">Connect Box.com</a>
      <label style="margin-top: 14px;">
        <span>Box Folder ID</span>
        <input type="text" name="box_folder_id" value="${escapeHtml(store.box_folder_id || "")}" />
      </label>
    </div>

    <button type="submit">Save Settings</button>
  </form>
</body>
</html>`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
