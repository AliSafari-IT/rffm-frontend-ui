# Deploying to rffm.cloud

The site is a static build (`npm run build` → `dist/`) served by
[Caddy](https://caddyserver.com) on the VPS, which gets and renews the HTTPS certificates
itself. GitHub Actions builds, tests and uploads it; nothing is built on the server.

```
git tag v0.1.0 ──► Deploy workflow ──► build + tests ──► rsync over SSH ──► /var/www/rffm.cloud/releases/<release>
                                                                            └─ current ─► newest release (symlink)
```

| | |
|---|---|
| Domain | `rffm.cloud` (`www.rffm.cloud` redirects to it) |
| Server | VPS `82.25.116.73`, Debian or Ubuntu |
| DNS | `A @ → 82.25.116.73`, `CNAME www → rffm.cloud` (already set) |
| Web root | `/var/www/rffm.cloud/current` → `releases/<release>`; the last 5 releases are kept |
| Caddy site | `/etc/caddy/sites/rffm.cloud.caddy` (from [deploy/rffm.cloud.caddy](../deploy/rffm.cloud.caddy)) |
| Deploy user | `rffm-deploy`: SSH key only, no password, no interactive shell, owns the web root only |

## One-time setup

You do these steps yourself: they need your server login and create the deploy key.

1. **Create a key pair for deployments** (on your computer, not the server). Use it for
   nothing else:

   ```bash
   ssh-keygen -t ed25519 -N '' -C rffm-deploy -f ~/.ssh/rffm-deploy
   ```

2. **Set up the server.** Copy the setup script, the Caddy site and the *public* key to
   the VPS and run the script as root:

   ```bash
   scp deploy/setup-server.sh deploy/rffm.cloud.caddy deploy/rffm-release ~/.ssh/rffm-deploy.pub root@82.25.116.73:/tmp/
   ssh root@82.25.116.73 'bash /tmp/setup-server.sh /tmp/rffm-deploy.pub'
   ```

   The script installs Caddy and rsync, creates `rffm-deploy` and the web root with a
   placeholder page, installs the release helper `rffm-release` and the Caddy site, and
   opens ports 80 and 443 if `ufw` is active. An existing Caddyfile with other sites is
   kept: the site is added with `import sites/*`.
   It stops without changing anything if another program (nginx, Apache) already uses
   ports 80/443: see [Another web server on the VPS](#another-web-server-on-the-vps). It is
   safe to run again. At the end it prints the server's SSH host keys.

   Check: <https://rffm.cloud> shows "Coming soon" with a valid certificate (Caddy needs
   DNS to point at the VPS and ports 80/443 open to get it; give it a minute).

3. **Add the secrets** in GitHub: *rffm-frontend-ui → Settings → Secrets and variables →
   Actions → New repository secret*:

   | Secret | Value |
   |---|---|
   | `DEPLOY_SSH_KEY` | the whole private key file, `~/.ssh/rffm-deploy` |
   | `DEPLOY_KNOWN_HOSTS` | the host-key lines the setup script printed |

   Optional *variables* (same page, Variables tab): `DEPLOY_HOST` (default `82.25.116.73`),
   `DEPLOY_PORT` (`22`; the script tells you if sshd uses another port), `DEPLOY_USER`
   (`rffm-deploy`), `VITE_API_BASE_URL` (`/api`).

   Then delete the private key from your computer, or keep it somewhere safe: GitHub never
   shows it again.

## Deploying

Tag a version and push the tag:

```bash
git tag v0.1.0
git push origin v0.1.0
```

or run *Actions → Deploy → Run workflow* for the current `main`. The workflow lints, tests
and builds, uploads the build to a new release folder and runs `rffm-release activate` on
the server. That switches `current` to it (atomic: a visitor never sees a half-uploaded
site) and deletes all but the last 5 releases, under a lock shared with rollbacks, never
deleting the live one. Then the workflow checks that <https://rffm.cloud> answers.

## Rollback

List the releases on the server (`*` marks the live one) and make an earlier one live:

```bash
ssh -i ~/.ssh/rffm-deploy rffm-deploy@82.25.116.73 rffm-release list
ssh -i ~/.ssh/rffm-deploy rffm-deploy@82.25.116.73 rffm-release activate <release>
```

Add `-p <port>` if sshd does not use port 22 (the `DEPLOY_PORT` variable). As root on the
server, run `sudo -u rffm-deploy rffm-release ...` instead. Or re-run the Deploy workflow
of an earlier tag.

## Another web server on the VPS

If nginx already serves other sites on the VPS, keep it and skip Caddy. Run the setup
script with `--no-caddy`: it still installs rsync (the workflow uploads with it), the
`rffm-deploy` user, the web root and `rffm-release`.

```bash
ssh root@82.25.116.73 'bash /tmp/setup-server.sh --no-caddy /tmp/rffm-deploy.pub'
```

Then serve `/var/www/rffm.cloud/current` with a server block like this and get a
certificate with `certbot --nginx -d rffm.cloud -d www.rffm.cloud`:

```nginx
server {
    server_name rffm.cloud;
    root /var/www/rffm.cloud/current;
    location /assets/ { try_files $uri =404; add_header Cache-Control "public, max-age=31536000, immutable"; }
    location / { try_files $uri /index.html; add_header Cache-Control "no-cache"; }
    # listen 443 ssl; ... (added by certbot)
}
server {
    server_name www.rffm.cloud;
    return 301 https://rffm.cloud$request_uri;
}
```

## Later

- **API:** when rffm-backend-api runs on the VPS, uncomment the `handle /api/*` block in
  `rffm.cloud.caddy` (reverse proxy to the API) and re-run the setup script. The site's
  routes are exclusive `handle` blocks, so `/api/*` requests reach the API, not the app's
  fallback, and the app's default `VITE_API_BASE_URL=/api` reaches it from the same
  origin. (With nginx: a `location /api/ { proxy_pass http://127.0.0.1:8000; }` block.)
- **DNS TTL:** raise the A record's TTL from 60 s to a few hours once the setup is stable.
- **Email** stays disabled for the domain (null MX, SPF `-all`, DMARC reject) until the
  site needs to send mail.
