#!/usr/bin/env bash
# One-time setup of the rffm.cloud web server, on a Debian or Ubuntu VPS. Run as root:
#
#   sudo bash setup-server.sh [--no-caddy] /path/to/rffm-deploy.pub [public-ip]
#
# It installs rsync and Caddy (automatic HTTPS), creates the user `rffm-deploy` that the
# GitHub deploy workflow logs in as (with the given public key only), creates
# /var/www/rffm.cloud, installs the release helper `rffm-release` and the Caddy site,
# and prints the value for the DEPLOY_KNOWN_HOSTS secret. Safe to run again.
#
# An existing Caddyfile is kept (and backed up): the site is added through
# `import sites/*`. Only the package's unmodified default (the welcome page on :80) is
# replaced. --no-caddy skips Caddy, for a server that already runs nginx or similar
# (docs/deployment.md).
set -euo pipefail

WITH_CADDY=1
if [[ ${1:-} == --no-caddy ]]; then
	WITH_CADDY=0
	shift
fi
PUBKEY_FILE=${1:?usage: setup-server.sh [--no-caddy] /path/to/rffm-deploy.pub [public-ip]}
PUBLIC_IP=${2:-82.25.116.73}
DEPLOY_USER=rffm-deploy
WEB_ROOT=/var/www/rffm.cloud
HERE=$(cd "$(dirname "$0")" && pwd)

[[ $EUID -eq 0 ]] || { echo "run as root (sudo)" >&2; exit 1; }
command -v apt-get >/dev/null || { echo "this script is for Debian/Ubuntu (apt)" >&2; exit 1; }
for f in rffm.cloud.caddy rffm-release; do
	[[ -f $HERE/$f ]] || { echo "$f must be next to this script" >&2; exit 1; }
done
grep -qE '^(ssh-ed25519|ssh-rsa|ecdsa-sha2-)' "$PUBKEY_FILE" || { echo "$PUBKEY_FILE is not an SSH public key" >&2; exit 1; }

# Something else on ports 80/443 (nginx, Apache, another proxy) would block Caddy.
busy=""
if [[ $WITH_CADDY == 1 ]] && command -v ss >/dev/null; then
	busy=$(ss -ltnpH '( sport = :80 or sport = :443 )' | grep -v caddy || true)
fi
if [[ -n $busy ]]; then
	echo "Ports 80/443 are already used by another program:" >&2
	echo "$busy" >&2
	echo "Keep it and run this script with --no-caddy. If that program is a Caddy in Docker" >&2
	echo "(docker-proxy), then run shared-caddy/install.sh; see docs/deployment.md." >&2
	exit 1
fi

if [[ $WITH_CADDY == 1 ]]; then echo "==> Installing rsync and Caddy"; else echo "==> Installing rsync"; fi
apt-get update -q
apt-get install -y -q rsync util-linux
if [[ $WITH_CADDY == 1 ]] && ! command -v caddy >/dev/null; then
	apt-get install -y -q debian-keyring debian-archive-keyring apt-transport-https curl gnupg
	curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' |
		gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
	curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' \
		>/etc/apt/sources.list.d/caddy-stable.list
	apt-get update -q
	apt-get install -y -q caddy
fi

echo "==> Deploy user $DEPLOY_USER"
id "$DEPLOY_USER" >/dev/null 2>&1 || useradd --create-home --shell /bin/bash "$DEPLOY_USER"
passwd -l "$DEPLOY_USER" >/dev/null # key login only
install -d -m 700 -o "$DEPLOY_USER" -g "$DEPLOY_USER" "/home/$DEPLOY_USER/.ssh"
echo "no-port-forwarding,no-agent-forwarding,no-X11-forwarding,no-pty $(cat "$PUBKEY_FILE")" \
	>"/home/$DEPLOY_USER/.ssh/authorized_keys"
chown "$DEPLOY_USER:$DEPLOY_USER" "/home/$DEPLOY_USER/.ssh/authorized_keys"
chmod 600 "/home/$DEPLOY_USER/.ssh/authorized_keys"

echo "==> Web root $WEB_ROOT"
install -d -m 755 -o "$DEPLOY_USER" -g "$DEPLOY_USER" "$WEB_ROOT" "$WEB_ROOT/releases"
if [[ ! -e $WEB_ROOT/current ]]; then
	# A placeholder until the first deploy.
	install -d -m 755 -o "$DEPLOY_USER" -g "$DEPLOY_USER" "$WEB_ROOT/releases/placeholder"
	echo '<!doctype html><title>RFFM</title><p>RFFM: River Flow &amp; Flood Modelling. Coming soon.</p>' \
		>"$WEB_ROOT/releases/placeholder/index.html"
	chown "$DEPLOY_USER:$DEPLOY_USER" "$WEB_ROOT/releases/placeholder/index.html"
	ln -sfn releases/placeholder "$WEB_ROOT/current"
	chown -h "$DEPLOY_USER:$DEPLOY_USER" "$WEB_ROOT/current"
fi

echo "==> Release helper /usr/local/bin/rffm-release"
install -m 755 "$HERE/rffm-release" /usr/local/bin/rffm-release

# The Caddyfile the caddy package installs, without comments and blank lines.
is_package_default() {
	[[ "$(sed -e 's/#.*//' -e 's/[[:space:]]\+/ /g' -e 's/^ //' -e 's/ $//' /etc/caddy/Caddyfile | grep -v '^$')" == \
		"$(printf ':80 {\nroot * /usr/share/caddy\nfile_server\n}')" ]]
}

if [[ $WITH_CADDY == 1 ]]; then
	echo "==> Caddy site"
	install -d /etc/caddy/sites
	install -m 644 "$HERE/rffm.cloud.caddy" /etc/caddy/sites/rffm.cloud.caddy
	if ! grep -q '^import sites/\*' /etc/caddy/Caddyfile 2>/dev/null; then
		if [[ ! -f /etc/caddy/Caddyfile ]]; then
			echo 'import sites/*' >/etc/caddy/Caddyfile
		elif is_package_default; then
			# The package's welcome page on :80 would shadow the HTTP->HTTPS redirect.
			cp /etc/caddy/Caddyfile "/etc/caddy/Caddyfile.bak.$(date +%Y%m%d%H%M%S)"
			echo 'import sites/*' >/etc/caddy/Caddyfile
		elif grep -q '/usr/share/caddy' /etc/caddy/Caddyfile; then
			echo "/etc/caddy/Caddyfile is customised but still has the package's welcome site" >&2
			echo "(root /usr/share/caddy). Remove that site block yourself, add the line" >&2
			echo "'import sites/*', and run this script again. Nothing in it was changed." >&2
			exit 1
		else
			cp /etc/caddy/Caddyfile "/etc/caddy/Caddyfile.bak.$(date +%Y%m%d%H%M%S)"
			printf '\nimport sites/*\n' >>/etc/caddy/Caddyfile
		fi
	fi
	caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
	systemctl enable --now caddy
	systemctl reload caddy
fi

if [[ $WITH_CADDY == 1 ]] && command -v ufw >/dev/null && ufw status 2>/dev/null | grep -q 'Status: active'; then
	echo "==> Opening ports 80 and 443 in ufw"
	ufw allow 80/tcp
	ufw allow 443/tcp
fi

echo
echo "Done. Add this as the GitHub secret DEPLOY_KNOWN_HOSTS (rffm-frontend-ui):"
echo
for key in /etc/ssh/ssh_host_ed25519_key.pub /etc/ssh/ssh_host_ecdsa_key.pub; do
	[[ -f $key ]] && echo "$PUBLIC_IP $(cut -d' ' -f1,2 "$key")"
done
port=$( (sshd -T 2>/dev/null || true) | awk '/^port /{print $2; exit}')
if [[ -n $port && $port != 22 ]]; then
	echo
	echo "sshd listens on port $port: set the GitHub variable DEPLOY_PORT=$port and use"
	echo "[$PUBLIC_IP]:$port instead of $PUBLIC_IP at the start of the lines above."
fi
