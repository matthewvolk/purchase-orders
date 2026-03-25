import bigrequest from "bigrequest";
import type { DrizzleD1Database } from "drizzle-orm/d1";

import type { Store } from "../db";
import { updateScriptUuids } from "../db";

function buildSettingsScriptHtml(store: Store): string {
  const settings = {
    hash: store.hash,
    requirePoNumber: !!store.requirePoNumber,
    enablePoFileUpload: !!store.enablePoFileUpload,
    requirePoFile: !!store.requirePoFile,
    poFormMessage: store.poFormMessage,
    defaultOrderStatusId: store.defaultOrderStatusId,
    paymentMethodOverrideSelector: store.paymentMethodOverrideSelector,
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
  if (data.poProvidedLater) formData.append("poProvidedLater", "true");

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

async function deleteAllScripts(store: Store): Promise<void> {
  const client = bigrequest.rest({
    storeHash: store.hash,
    accessToken: store.accessToken,
  });

  const listRes = await client.v3["/content/scripts"].GET({
    params: { header: { Accept: "application/json" } },
  });
  const scripts = listRes?.data?.data;
  if (!Array.isArray(scripts)) return;

  for (const script of scripts) {
    if (!script.uuid) continue;
    try {
      await client.v3["/content/scripts/{uuid}"].DELETE({
        params: {
          header: { Accept: "application/json" },
          path: { uuid: script.uuid },
        },
      });
    } catch {
      // Script may already be deleted
    }
  }
}

export async function installScripts(
  db: DrizzleD1Database,
  store: Store,
  appUrl: string
): Promise<void> {
  // Delete any existing scripts to avoid hitting the limit
  await deleteAllScripts(store);

  const client = bigrequest.rest({
    storeHash: store.hash,
    accessToken: store.accessToken,
  });

  const settingsRes = await client.v3["/content/scripts"].POST({
    params: {
      header: { Accept: "application/json", "Content-Type": "application/json" },
    },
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
  });

  const checkoutRes = await client.v3["/content/scripts"].POST({
    params: {
      header: { Accept: "application/json", "Content-Type": "application/json" },
    },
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
  });

  const confirmRes = await client.v3["/content/scripts"].POST({
    params: {
      header: { Accept: "application/json", "Content-Type": "application/json" },
    },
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
  });

  // openapi-fetch returns { data: { data: { uuid } }, error }
  await updateScriptUuids(db, store.hash, {
    settingsScriptUuid: settingsRes.data?.data?.uuid ?? "",
    checkoutScriptUuid: checkoutRes.data?.data?.uuid ?? "",
    confirmScriptUuid: confirmRes.data?.data?.uuid ?? "",
  });
}

export async function updateSettingsScript(store: Store): Promise<void> {
  if (!store.settingsScriptUuid) return;

  const client = bigrequest.rest({
    storeHash: store.hash,
    accessToken: store.accessToken,
  });

  await client.v3["/content/scripts/{uuid}"].PUT({
    params: {
      header: { Accept: "application/json", "Content-Type": "application/json" },
      path: { uuid: store.settingsScriptUuid },
    },
    body: {
      html: buildSettingsScriptHtml(store),
    },
  });
}

export async function removeScripts(
  db: DrizzleD1Database,
  store: Store
): Promise<void> {
  await deleteAllScripts(store);

  await updateScriptUuids(db, store.hash, {
    settingsScriptUuid: "",
    checkoutScriptUuid: "",
    confirmScriptUuid: "",
  });
}

export async function ensureScriptsInstalled(
  db: DrizzleD1Database,
  store: Store,
  appUrl: string
): Promise<void> {
  if (
    !store.settingsScriptUuid ||
    !store.checkoutScriptUuid ||
    !store.confirmScriptUuid
  ) {
    await installScripts(db, store, appUrl);
  }
}
