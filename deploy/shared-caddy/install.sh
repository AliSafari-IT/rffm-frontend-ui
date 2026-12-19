#!/usr/bin/env bash
# Puts rffm.cloud on a VPS whose ports 80/443 belong to the asafarim-com stack's Caddy in
# Docker. Run as root, after `setup-server.sh --no-caddy` (deploy user, web root, rsync):
#
#   sudo bash install.sh
#
# 1. installs this folder to /opt/rffm/shared-caddy and starts the rffm-web container
#    (compose project `rffm`) on edge_net, serving /var/www/rffm.cloud/current;
# 2. installs rffm.caddy as that Caddy's sites.local/rffm.caddy, the way the other stacks
#    do: validate the WHOLE live config with the file in, using the live Caddy's image ->
#    swap, keeping the previous file -> graceful reload -> check the running Caddy reads
#    this exact file. Any failure restores the previous file and reloads again.
#
# Safe to run again (after changing any file here). Deploys don't need it: they only
# change files under /var/www/rffm.cloud.
set -euo pipefail

HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
LIVE_REPO_DIR=${LIVE_REPO_DIR:-/var/repos/asafarim-com}
LIVE_DIR=$LIVE_REPO_DIR/infra/caddy
DEST_DIR=${RFFM_INSTALL_DIR:-/opt/rffm/shared-caddy}
export RFFM_WEB_ROOT=${RFFM_WEB_ROOT:-/var/www/rffm.cloud}
NAME=rffm

die() { echo "install: $*" >&2; exit 1; }
[[ $EUID -eq 0 ]] || die "run as root (sudo bash install.sh)"
[[ -e $RFFM_WEB_ROOT/current ]] || die "no $RFFM_WEB_ROOT/current: run setup-server.sh --no-caddy first"

live_id=$(docker ps -q --filter label=com.docker.compose.project=asafarim-com \
	--filter label=com.docker.compose.service=caddy | head -n 1)
if [[ -z $live_id ]]; then
	die "no running asafarim-com Caddy. After the shared-edge cutover, publish rffm.caddy with the edge's scripts/edge-deploy-site.sh instead (see the private deployment runbook)."
fi
grep -q '^import sites.local/\*.caddy' "$LIVE_DIR/Caddyfile" ||
	die "$LIVE_DIR/Caddyfile does not import sites.local/*.caddy (set LIVE_REPO_DIR to the asafarim-com checkout)"
docker network inspect edge_net >/dev/null 2>&1 || die "the docker network edge_net does not exist"
docker inspect -f '{{range $n, $_ := .NetworkSettings.Networks}}{{$n}} {{end}}' "$live_id" | grep -qw edge_net ||
	die "the live Caddy is not on edge_net. Once, with no restart: docker network connect edge_net ${live_id:0:12}"

echo "==> rffm-web container"
install -d -m 755 "$DEST_DIR" "$DEST_DIR/web"
web_changed=0
if [[ -f $DEST_DIR/web/Caddyfile ]] && ! cmp -s "$HERE/web/Caddyfile" "$DEST_DIR/web/Caddyfile"; then web_changed=1; fi
install -m 644 "$HERE/compose.yml" "$HERE/rffm.caddy" "$DEST_DIR/"
install -m 644 "$HERE/web/Caddyfile" "$DEST_DIR/web/Caddyfile"
docker compose -p rffm -f "$DEST_DIR/compose.yml" up -d --remove-orphans
# Its admin API is off, so a changed web/Caddyfile takes a restart (a second or two).
[[ $web_changed == 0 ]] || docker compose -p rffm -f "$DEST_DIR/compose.yml" restart rffm-web
# Reachable from the live Caddy? (busybox wget in the caddy image)
for _ in $(seq 1 15); do
	docker exec "$live_id" wget -q -O /dev/null http://rffm-web:8080/ 2>/dev/null && ok=1 && break
	sleep 1
done
[[ ${ok:-} == 1 ]] || die "the live Caddy cannot reach rffm-web:8080 (docker compose -p rffm logs)"

echo "==> Site file sites.local/$NAME.caddy"
(
	dest="$LIVE_DIR/sites.local/$NAME.caddy"
	prev="$dest.prev"
	had_prev=false
	# The lock the other stacks take for the live Caddy's sites.local/: one swap and reload at a time.
	exec 9>"$LIVE_REPO_DIR/.igs-live-site.lock"
	flock -w 300 9 || die "the live site lock is busy"

	candidate=$(mktemp -d)
	trap 'rm -rf "$candidate"' EXIT
	cp -R "$LIVE_DIR/." "$candidate/"
	mkdir -p "$candidate/sites.local"
	cp "$HERE/rffm.caddy" "$candidate/sites.local/$NAME.caddy"
	image=$(docker inspect -f '{{.Config.Image}}' "$live_id")
	if ! docker run --rm -v "$candidate:/etc/caddy:ro" "$image" \
		caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >"$candidate.log" 2>&1; then
		tail -n 20 "$candidate.log" >&2
		rm -f "$candidate.log"
		die "rffm.caddy is invalid with the live config; nothing changed"
	fi
	rm -f "$candidate.log"

	mkdir -p "$LIVE_DIR/sites.local"
	if [[ -f $dest ]]; then cp -p "$dest" "$prev"; had_prev=true; fi
	cp "$HERE/rffm.caddy" "$dest.next"
	chmod 644 "$dest.next"
	mv -f "$dest.next" "$dest"

	restore() {
		echo "install: $1; restoring the previous site file" >&2
		if [[ $had_prev == true ]]; then mv -f "$prev" "$dest"; else rm -f "$dest"; fi
		docker exec "$live_id" caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile ||
			echo "install: the reload after the restore failed too; the live Caddy keeps its last loaded config" >&2
		exit 1
	}
	docker exec "$live_id" caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile || restore "caddy reload failed"
	host_sum=$(sha256sum "$dest" | awk '{print $1}')
	live_sum=$(docker exec "$live_id" sha256sum "/etc/caddy/sites.local/$NAME.caddy" | awk '{print $1}' || true)
	[[ $host_sum == "$live_sum" ]] || restore "the live Caddy does not see the new file"
	echo "the live Caddy serves sites.local/$NAME.caddy (sha256 ${host_sum:0:16})"
)

echo "==> Check https://rffm.cloud (the first certificate can take a minute)"
for _ in $(seq 1 30); do
	code=$(curl -s -o /dev/null -w '%{http_code}' --resolve rffm.cloud:443:127.0.0.1 https://rffm.cloud/ || true)
	[[ $code == 200 ]] && break
	sleep 3
done
if [[ ${code:-} == 200 ]]; then
	echo "https://rffm.cloud answers 200."
else
	echo "https://rffm.cloud does not answer 200 yet (got ${code:-nothing}); see: docker logs ${live_id:0:12} | grep -i rffm" >&2
fi
