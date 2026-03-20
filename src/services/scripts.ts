import bigrequest from "bigrequest";

import type { Store } from "../db";
import { updateScriptUuids } from "../db";

interface ScriptResponse {
  data: { uuid: string };
}

function buildSettingsScriptHtml(store: Store): string {
  const settings = {
    hash: store.hash,
    requirePoNumber: !!store.require_po_number,
    enablePoFileUpload: !!store.enable_po_file_upload,
    requirePoFile: !!store.require_po_file,
    poFormMessage: store.po_form_message,
    defaultOrderStatusId: store.default_order_status_id,
    paymentMethodOverrideSelector: store.payment_method_override_selector,
  };

  return `<script>var fortressPoStoreSettings = ${JSON.stringify(settings, null, 2)};</script>`;
}

function buildConfirmScriptHtml(appUrl: string): string {
  return `<script>
(async () => {
  const sessionId = localStorage.getItem("fortressposid");
  if (!sessionId) return;

  const orderId = {{checkout.order.id}};
  const timestamp = localStorage.getItem("fortressposid_timestamp");
  const maxAge = 60 * 60 * 1000;

  if (timestamp && (Date.now() - parseInt(timestamp)) > maxAge) {
    localStorage.removeItem("fortressposid");
    localStorage.removeItem("fortressposid_timestamp");
    return;
  }

  var db;
  try {
    db = await new Promise(function(resolve, reject) {
      var req = indexedDB.open("FortressPO", 1);
      req.onerror = function() { reject(req.error); };
      req.onsuccess = function() { resolve(req.result); };
      req.onupgradeneeded = function(e) {
        e.target.result.createObjectStore("po_data", { keyPath: "sessionId" });
      };
    });
  } catch (e) {
    console.error("[FortressPO] IndexedDB open failed:", e);
    return;
  }

  var data;
  try {
    var tx = db.transaction("po_data", "readonly");
    data = await new Promise(function(resolve, reject) {
      var req = tx.objectStore("po_data").get(sessionId);
      req.onerror = function() { reject(req.error); };
      req.onsuccess = function() { resolve(req.result); };
    });
  } catch (e) {
    console.error("[FortressPO] IndexedDB read failed:", e);
    db.close();
    return;
  }

  if (!data) { db.close(); return; }

  var formData = new FormData();
  formData.append("orderId", orderId.toString());
  formData.append("storeHash", data.storeHash);
  if (data.poNumber) formData.append("poNumber", data.poNumber);
  if (data.file) formData.append("poFile", data.file, data.fileName);

  try {
    var res = await fetch("${appUrl}/checkout", {
      method: "POST",
      body: formData,
    });

    if (res.ok) {
      localStorage.removeItem("fortressposid");
      localStorage.removeItem("fortressposid_timestamp");
      var cleanTx = db.transaction("po_data", "readwrite");
      cleanTx.objectStore("po_data").delete(sessionId);
    } else {
      console.error("[FortressPO] Server error:", res.status);
    }
  } catch (err) {
    console.error("[FortressPO] Network error:", err);
  }

  db.close();
})();
</script>`;
}

export async function installScripts(
  db: D1Database,
  store: Store,
  appUrl: string
): Promise<void> {
  const client = bigrequest.rest({
    storeHash: store.hash,
    accessToken: store.access_token,
  });

  const settingsRes = (await (client.v3 as any).POST("/content/scripts", {
    body: {
      name: "PO Store Settings Script",
      description:
        "Store-specific app settings for Purchase Orders by Fortress",
      html: buildSettingsScriptHtml(store),
      auto_uninstall: true,
      load_method: "default",
      location: "head",
      visibility: "checkout",
      kind: "script_tag",
      consent_category: "essential",
      enabled: true,
    },
  })) as ScriptResponse;

  const checkoutRes = (await (client.v3 as any).POST("/content/scripts", {
    body: {
      name: "PO Checkout Script",
      description:
        "Purchase order checkout form for Purchase Orders by Fortress",
      src: `${appUrl}/checkout.js`,
      auto_uninstall: true,
      load_method: "default",
      location: "footer",
      visibility: "checkout",
      kind: "src",
      consent_category: "essential",
      enabled: true,
    },
  })) as ScriptResponse;

  const confirmRes = (await (client.v3 as any).POST("/content/scripts", {
    body: {
      name: "PO Order Confirmation Script",
      description:
        "Order confirmation script for Purchase Orders by Fortress",
      html: buildConfirmScriptHtml(appUrl),
      auto_uninstall: true,
      load_method: "default",
      location: "footer",
      visibility: "order_confirmation",
      kind: "script_tag",
      consent_category: "essential",
      enabled: true,
    },
  })) as ScriptResponse;

  await updateScriptUuids(db, store.hash, {
    settings_script_uuid: settingsRes.data.uuid,
    checkout_script_uuid: checkoutRes.data.uuid,
    confirm_script_uuid: confirmRes.data.uuid,
  });
}

export async function updateSettingsScript(store: Store): Promise<void> {
  if (!store.settings_script_uuid) return;

  const client = bigrequest.rest({
    storeHash: store.hash,
    accessToken: store.access_token,
  });

  await (client.v3 as any).PUT(`/content/scripts/${store.settings_script_uuid}`, {
    body: {
      html: buildSettingsScriptHtml(store),
    },
  });
}

export async function removeScripts(
  db: D1Database,
  store: Store
): Promise<void> {
  const client = bigrequest.rest({
    storeHash: store.hash,
    accessToken: store.access_token,
  });

  const uuids = [
    store.settings_script_uuid,
    store.checkout_script_uuid,
    store.confirm_script_uuid,
  ].filter(Boolean) as string[];

  for (const uuid of uuids) {
    try {
      await (client.v3 as any).DELETE(`/content/scripts/${uuid}`);
    } catch {
      // Script may already be deleted
    }
  }

  await updateScriptUuids(db, store.hash, {
    settings_script_uuid: "",
    checkout_script_uuid: "",
    confirm_script_uuid: "",
  });
}

export async function ensureScriptsInstalled(
  db: D1Database,
  store: Store,
  appUrl: string
): Promise<void> {
  if (
    !store.settings_script_uuid ||
    !store.checkout_script_uuid ||
    !store.confirm_script_uuid
  ) {
    await installScripts(db, store, appUrl);
  }
}
