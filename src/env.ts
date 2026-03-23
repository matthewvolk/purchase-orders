export interface Env {
  DB: D1Database;
  CF_VERSION_METADATA: WorkerVersionMetadata;
  APP_URL: string;
  BIGC_CLIENT_ID: string;
  BIGC_CLIENT_SECRET: string;
  BOX_CLIENT_ID: string;
  BOX_CLIENT_SECRET: string;
  SENTRY_DSN: string;
}
