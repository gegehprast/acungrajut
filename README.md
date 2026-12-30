# Acung Rajut

Online shop for handmade crochet: storefront, admin panel and CMS. The shop and admin panel are in Indonesian.

This is the [bunkit](https://github.com/gegehprast/bunkit) port of the original Next.js version. It keeps that design and adds a backend, an admin panel and ordering. It runs on Bun, with PostgreSQL, Redis, React and Tailwind CSS.

- **Made to order**: the catalog shows what was made before. Customers order a piece as it is, ask for changes, or describe something new
- **Custom requests**: the customer sends a description and photos, the shop replies with a price for each variation, and accepting it creates one order
- **Shop**: catalog with variants and optional stock, search, guest checkout, accounts, vouchers, shipping by weight, order tracking, gallery
- **WhatsApp**: the shop sends no emails. Customers contact the shop, and staff send customers news about their orders, with ready-written messages that open in WhatsApp. No WhatsApp API is needed
- **Payment**: manual bank transfer; the customer uploads a proof and an admin confirms it
- **Admin** (`/admin`): sales dashboard, orders, custom requests, products, categories, vouchers, shipping, photos, pages, users and settings, with live notifications

## Deploy

You need a server with Docker Compose.

```sh
cp .env.example .env   # fill in the passwords and address
docker compose up -d --build
```

The shop runs on port 3000. Sign in at `/login` with `ADMIN_EMAIL` and `ADMIN_PASSWORD`, then open `/admin`.

`APP_URL` must be exactly the address that visitors use; signing in and ordering are refused from any other.

For HTTPS, point a domain at the server, set `DOMAIN`, `APP_URL` and `WEB_PORT` as described in `.env.example`, and run:

```sh
docker compose --profile https up -d --build
```

If you use your own reverse proxy, it must pass on `Host`, `X-Forwarded-For` and WebSocket upgrades. Set `TRUSTED_PROXY` if its address is outside `172.16.0.0/12`.

### Dokploy

Create a Compose service of type Docker Compose (not Stack) from this repository, with compose path `./docker-compose.yml`. Fill in the Environment tab as in `.env.example`, with these differences:

```sh
APP_URL=https://shop.example.com
# Dokploy's own panel uses port 3000
WEB_PORT=127.0.0.1:3080
# Dokploy's proxy is on an overlay network, normally 10.x
TRUSTED_PROXY=10.0.0.0/8
```

Then add the domain to service `web`, port 80, with HTTPS and Let's Encrypt, and deploy. Leave the `https` profile off, since Dokploy handles HTTPS.

If the deploy log warns that another app also has a service called `api`, rename one of them; requests could otherwise reach the wrong app.

### Cloudflare

The shop works behind Cloudflare's proxy: nginx reads the visitor's address from Cloudflare's header, but only on requests that come from [Cloudflare's addresses](https://www.cloudflare.com/ips/). If that list changes, update `docker/nginx/default.conf.template`. Cloudflare Tunnel is not covered.

Set SSL/TLS to Full (strict); Flexible can cause endless redirects. Don't add a "Cache Everything" rule, because it could store private pages and photos.

### Before opening the shop

With `SEED_DEMO=true` the shop starts with example content. Replace:

- the shop's WhatsApp number, under Pengaturan. Without it customers have no way to contact you
- the bank account, in the same place. **Customers are told to transfer money to it.**
- prices, stock, sizes and descriptions
- shipping prices, the `RAJUT10` voucher and the pages

### Passwords

Customers who forgot their password ask on WhatsApp. An admin creates a one-time link under Pengguna and sends it to them. If no admin can sign in, create a link on the server with the account's email or WhatsApp number:

```sh
docker compose exec api bun scripts/password-link.ts you@example.com
```

### Services

| Service | Does |
| --- | --- |
| `web` | nginx: the built frontend and photos, and a proxy to `api` |
| `api` | HTTP API and WebSocket |
| `worker` | cancels unpaid orders |
| `setup` | applies migrations and creates the admin, then exits |
| `postgres`, `redis` | data; sessions and cache |
| `caddy` | HTTPS, only with the `https` profile |

### Update

```sh
git pull && docker compose up -d --build
```

### Back up

Back up the database and both file volumes (photos and payment proofs):

```sh
docker compose exec -T postgres pg_dump -U acungrajut -Fc acungrajut > shop.dump
docker compose exec -T api tar -cz -C /data uploads private > files.tar.gz
```

Restore into a running stack:

```sh
docker compose stop api worker
docker compose exec -T postgres pg_restore -U acungrajut -d acungrajut --clean --if-exists < shop.dump
docker compose start api worker
docker compose exec -T api tar -xz -C /data < files.tar.gz
docker compose exec redis redis-cli incr cache:version
```

## Develop

You need Bun 1.3.3 or newer and Docker.

```sh
bun install
cp apps/backend/.env.example apps/backend/.env.local
bun run dev:services        # Postgres and Redis
bun run backend:db:migrate
bun run backend:db:seed
bun run dev                 # http://localhost:5173
```

| Command | Does |
| --- | --- |
| `bun run check` | format and fix with Biome |
| `bun run lint` | Biome and type checks |
| `bun run test` | tests (needs `dev:services`; uses its own database) |
| `bun run generate` | regenerate the frontend's API types after changing a route |

### Layout

```
apps/backend     API, worker, migrations, seed data
apps/frontend    src/store is the shop, src/admin the admin panel
packages         bunkit's server and result packages, vendored
docker           nginx and Caddy configuration
```

### bunkit

The `@bunkit/*` packages aren't on npm, so `packages/` holds a copy. Make changes in the bunkit repository, then copy them here:

```sh
BUNKIT_DIR=~/path/to/bunkit bun run bunkit:sync
```

## License

The code is under the [MIT License](LICENSE). The Acung Rajut brand is not: the name, the logo and icons (also where they are drawn in code, such as `Logo.tsx` and `shapes.ts`) and the product photos in `apps/backend/seed/images` remain the property of Acung Rajut. Replace them if you use this code for your own shop.
