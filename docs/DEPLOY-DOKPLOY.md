# Deploying Staffbook on a VPS with Dokploy

This deploys the whole stack (Postgres → migrations → app) as a single Dokploy
**Compose** service using [`docker-compose.dokploy.yml`](../docker-compose.dokploy.yml).
Dokploy's Traefik serves your domain over HTTPS and routes it to the app. Postgres is never
exposed to the internet.

```
Internet ──HTTPS──▶ Traefik (Dokploy) ──dokploy-network──▶ app:3000
                                                             │ internal network
                                                     db:5432 ◀┘   (volume: pgdata)
   one-shot on every deploy:  migrate ──▶ seed (only if SEED_DEMO_DATA=true and table empty)
```

## 0. Before you start

- A VPS with Dokploy installed (`curl -sSL https://dokploy.com/install.sh | sh`), and you can
  log in to the Dokploy dashboard. **At least 2 GB RAM** is recommended, because the image is
  built on the server. On 1 GB, add swap first (see Troubleshooting).
- A domain or subdomain, e.g. `staffbook.example.com`.
- The repo pushed to GitHub: `https://github.com/namassist/test-ts`.

## 1. Point DNS at the VPS

At your DNS provider, create an **A record**:

| Type | Name | Value |
|---|---|---|
| A | `staffbook` (or `@`) | your VPS public IPv4 |

If you use Cloudflare, set it to **DNS only** (grey cloud) until the certificate is issued.
Check it with `dig +short staffbook.example.com`, which should print your VPS IP.

## 2. Give Dokploy access to the repo

Dokploy → **Settings → Git → GitHub → Create GitHub App**, follow the GitHub prompts, then
**Install** the app on the `namassist/test-ts` repository.

> If the repo is public, you can skip this and use the **Git** provider with the clone URL
> instead, but the GitHub provider also gives you auto-deploy on push.

## 3. Create the project and compose service

1. **Projects → Create Project** → name: `staffbook`.
2. Open it → **Create Service → Compose**.
   - Name: `staffbook`
   - Compose type: **Docker Compose**
3. In the service's **General** tab:
   - Provider: **GitHub**
   - Repository: `namassist/test-ts`
   - Branch: `main`
   - **Compose Path: `./docker-compose.dokploy.yml`** ← important, not the dev `docker-compose.yml`
   - **Save**

## 4. Set environment variables

**Environment** tab. Generate a password on any machine:

```bash
openssl rand -hex 24
```

Paste:

```env
POSTGRES_PASSWORD=<the value you just generated>
SEED_DEMO_DATA=true
```

**Save.**

- Use **letters and digits only** for the password. It is embedded in a connection URL, so
  characters like `@ / : #` would break it. `openssl rand -hex` is safe.
- **Keep this password.** Postgres sets it only when the volume is first created, so changing
  it later in Dokploy does *not* change the database password (see Troubleshooting).
- `SEED_DEMO_DATA=true` loads the 5,000 demo employees **once**, only into an empty table.
  Redeploys never wipe data. Remove it for a real, empty install.

Optional: `POSTGRES_USER`, `POSTGRES_DB` (both default to `staffbook`), `DATABASE_POOL_MAX` (default 10).

## 5. Add the domain

**Domains** tab → **Add Domain**:

| Field | Value |
|---|---|
| Service Name | **`app`** |
| Host | `staffbook.example.com` |
| Path | `/` |
| Container Port | **`3000`** |
| HTTPS | **on** |
| Certificate | **Let's Encrypt** |

**Save.**

## 6. Deploy

Click **Deploy**, then open **Deployments → (latest) → logs**. The first build takes a few
minutes. You should see, in order:

```
db       … healthy
migrate  ✓ migrations applied in …ms
seed     ✓ seeded 5000 employees and 29327 reviews in …ms
app      … Started
```

`migrate` and `seed` then show as **Exited (0)**. That is expected, because they're one-shot jobs.
`db` and `app` stay running.

## 7. Verify

```bash
curl https://staffbook.example.com/api/health
# {"status":"ok","db":{"status":"up","latencyMs":1}}
```

Then open `https://staffbook.example.com/employees` and try a filter, e.g.
`/employees?department=Engineering&sort=salary&order=desc`.

The first HTTPS request can take a minute while Let's Encrypt issues the certificate.

## 8. Updates (auto-deploy)

With the GitHub provider, **Autodeploy** (General tab) redeploys on every push to `main`:

```bash
git push origin main     # Dokploy rebuilds → migrate → app
```

Schema changes: edit `src/server/db/schema.ts` → `npm run db:generate` → commit the new file
in `drizzle/` → push. The `migrate` job applies it before the new app starts.

## 9. Backups

The database lives in the Docker volume `<compose-app-name>_pgdata`. Back it up with one of:

- **Dokploy → Settings → S3 Destinations** (add one), then in the service set up **Volume
  Backups** for `pgdata`, or
- a scheduled dump from the VPS:
  ```bash
  docker exec $(docker ps -qf name=staffbook.*-db-1) \
    pg_dump -U staffbook -d staffbook -Fc > staffbook-$(date +%F).dump
  ```

## Troubleshooting

| Symptom | Fix |
|---|---|
| Deploy fails: `POSTGRES_PASSWORD is required` | Set it in **Environment**, Save, Deploy again. |
| `404 page not found` (Traefik) | Domain → Service Name must be `app`, Container Port `3000`; DNS must point to the VPS. |
| Browser shows a certificate warning | DNS not propagated yet, or Cloudflare proxy (orange cloud) is on. Wait, or switch to DNS-only, then redeploy. |
| `app` is restarting; logs say `password authentication failed` | You changed `POSTGRES_PASSWORD` after the first deploy. Put the original back, **or** (this destroys data) delete the `pgdata` volume and redeploy. |
| Build killed / `exit code 137` | Out of memory during the build. Add swap: `sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile` and add `/swapfile none swap sw 0 0` to `/etc/fstab`. |
| `/api/health` returns 503 | App is up but can't reach Postgres. Check the `db` logs in Dokploy. |
| Need a DB shell | Dokploy → service → **Docker/Terminal** on `db`, or on the VPS: `docker exec -it $(docker ps -qf name=staffbook.*-db-1) psql -U staffbook`. |

## What's running

| Service | Image target | Lifetime | Exposed |
|---|---|---|---|
| `db` | `postgres:17-alpine` | always | internal only |
| `migrate` | `migrator` (prod deps + `drizzle/`) | runs, exits 0 | none |
| `seed` | `build` | runs, exits 0 (no-op unless enabled + empty) | none |
| `app` | `runtime` (`.output` only, non-root, healthcheck) | always | Traefik → :3000 |
