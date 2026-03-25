import * as Sentry from "@sentry/cloudflare";
import bigrequest from "bigrequest";
import { Hono } from "hono";

import { createDb, getStoreByHash } from "../db";
import type { Env } from "../env";
import { refreshBoxTokenIfNeeded, uploadFileToBox } from "../services/box";

const app = new Hono<{ Bindings: Env }>();

// POST /checkout — Process Purchase Order
app.post("/", async (c) => {
  const env = c.env;
  const db = createDb(env.DB);
  const formData = await c.req.formData();

  const orderId = formData.get("orderId") as string | null;
  const storeHash = formData.get("storeHash") as string | null;
  const poNumber = formData.get("poNumber") as string | null;
  const poFile = formData.get("poFile") as File | null;
  const poProvidedLater = formData.get("poProvidedLater") === "true";

  if (!orderId || !storeHash) {
    return c.json({ error: "Missing orderId or storeHash" }, 400);
  }

  const store = await getStoreByHash(db, storeHash);
  if (!store) {
    return c.json({ error: "Store not found" }, 404);
  }

  let staffNotes = "";
  if (poProvidedLater) {
    staffNotes = "PO Status: Will be provided later\n\n";
  } else if (poNumber) {
    staffNotes = `PO Number: ${poNumber}\n\n`;
  }

  // Upload file to Box if applicable
  if (
    poFile &&
    poFile.size > 0 &&
    store.enablePoFileUpload &&
    store.boxAccessToken &&
    store.boxFolderId
  ) {
    try {
      const accessToken = await refreshBoxTokenIfNeeded(
        db,
        store,
        env.BOX_CLIENT_ID,
        env.BOX_CLIENT_SECRET
      );

      const boxFileName = `BIGCOM_ORDER_${orderId}_${poFile.name}`;
      const fileId = await uploadFileToBox(
        accessToken,
        store.boxFolderId,
        boxFileName,
        poFile
      );

      staffNotes += `PO File: https://app.box.com/file/${fileId}`;
    } catch (err) {
      console.error(
        `[checkout] Box upload failed for order ${orderId}:`,
        err instanceof Error ? err.message : err
      );
      Sentry.captureException(err, {
        tags: { route: "checkout", operation: "box_upload" },
        extra: { orderId, storeHash },
      });
    }
  }

  // Update BigCommerce order
  const client = bigrequest.rest({
    storeHash: store.hash,
    accessToken: store.accessToken,
  });

  await client.v2["/orders/{order_id}"].PUT({
    params: {
      header: { Accept: "application/json", "Content-Type": "application/json" },
      path: { order_id: parseInt(orderId) },
    },
    body: {
      staff_notes: staffNotes,
      status_id: store.defaultOrderStatusId,
    },
  });

  return c.text("", 200);
});

export const checkoutRoutes = app;
