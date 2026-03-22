# Purchase Orders

A BigCommerce Single Click App that allows customers to submit purchase orders (number + optional file) at checkout. The PO number is added to the order's staff notes, and the file is uploaded to Box.com with a link in the notes.

## Stack

- **Runtime:** Cloudflare Workers (Hono)
- **Database:** Cloudflare D1 (SQLite) with Drizzle ORM
- **File storage:** Box.com (direct REST API)
- **BigCommerce API:** [bigrequest](https://www.npmjs.com/package/bigrequest)
- **Injector:** Plain JS (no React), bundled with esbuild

## Development

```bash
pnpm install
pnpm run db:migrate:local
pnpm run build:injector
pnpm run dev
```

Secrets are loaded from `.dev.vars` (see `.dev.vars.example` pattern in `wrangler.toml`).

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm run dev` | Start local dev server |
| `pnpm run deploy` | Build injector + deploy to Workers |
| `pnpm run build:injector` | Bundle checkout script with esbuild |
| `pnpm test` | Run tests |
| `pnpm run db:generate` | Generate migration from schema changes |
| `pnpm run db:migrate` | Apply migrations to remote D1 |
| `pnpm run db:migrate:local` | Apply migrations to local D1 |

## How It Works

1. **Settings script** injects store config into the checkout page
2. **Checkout script** renders a PO form when the configured offline payment method is selected
3. On submit, PO data is written to **IndexedDB** (no server call) and native checkout proceeds
4. **Confirmation script** reads from IndexedDB and POSTs the PO number + file to the server
5. Server uploads the file to **Box.com** and updates the BigCommerce order's staff notes

## Deployment

```bash
pnpm run deploy
```

Set production secrets via `wrangler secret put` and override `APP_URL` in the Cloudflare dashboard.
