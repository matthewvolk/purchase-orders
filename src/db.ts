import { drizzle, DrizzleD1Database } from "drizzle-orm/d1";
import { eq, sql } from "drizzle-orm";

import { stores, type Store } from "./schema";

export type { Store } from "./schema";

export function createDb(d1: D1Database): DrizzleD1Database {
  return drizzle(d1);
}

export async function getStoreByHash(
  db: DrizzleD1Database,
  hash: string
): Promise<Store | undefined> {
  const results = await db.select().from(stores).where(eq(stores.hash, hash));
  return results[0];
}

export async function upsertStore(
  db: DrizzleD1Database,
  hash: string,
  accessToken: string,
  scope: string
): Promise<Store> {
  await db
    .insert(stores)
    .values({ hash, accessToken, scope })
    .onConflictDoUpdate({
      target: stores.hash,
      set: {
        accessToken,
        scope,
        isInstalled: 1,
        updatedAt: sql`datetime('now')`,
      },
    });

  const store = await getStoreByHash(db, hash);
  if (!store) throw new Error(`Store ${hash} not found after upsert`);
  return store;
}

export async function markUninstalled(
  db: DrizzleD1Database,
  hash: string
): Promise<void> {
  await db
    .update(stores)
    .set({
      isInstalled: 0,
      settingsScriptUuid: null,
      checkoutScriptUuid: null,
      confirmScriptUuid: null,
      updatedAt: sql`datetime('now')`,
    })
    .where(eq(stores.hash, hash));
}

export async function updateStoreSettings(
  db: DrizzleD1Database,
  hash: string,
  settings: {
    enablePoFileUpload: number;
    requirePoNumber: number;
    requirePoFile: number;
    poFormMessage: string;
    defaultOrderStatusId: number;
    paymentMethodOverrideSelector: string;
    boxFolderId: string;
  }
): Promise<void> {
  await db
    .update(stores)
    .set({
      ...settings,
      updatedAt: sql`datetime('now')`,
    })
    .where(eq(stores.hash, hash));
}

export async function updateScriptUuids(
  db: DrizzleD1Database,
  hash: string,
  uuids: {
    settingsScriptUuid: string;
    checkoutScriptUuid: string;
    confirmScriptUuid: string;
  }
): Promise<void> {
  await db
    .update(stores)
    .set({
      ...uuids,
      updatedAt: sql`datetime('now')`,
    })
    .where(eq(stores.hash, hash));
}

export async function updateBoxTokens(
  db: DrizzleD1Database,
  hash: string,
  tokens: {
    boxAccessToken: string;
    boxRefreshToken: string;
    boxAccessTokenTtlMs: number;
    boxAcquiredAtMs: string;
  }
): Promise<void> {
  await db
    .update(stores)
    .set({
      ...tokens,
      updatedAt: sql`datetime('now')`,
    })
    .where(eq(stores.hash, hash));
}
