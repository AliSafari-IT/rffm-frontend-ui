#!/usr/bin/env bash
# Checks the rffm.cloud server has enough free disk space for a release. The Deploy workflow
# runs it on the server, over SSH, before it uploads anything:
#
#   ssh rffm-deploy@server bash -s < deploy/check-space.sh
#
# When space is low it removes this site's own old releases (never the live one, and it keeps
# the newest other one for a rollback) and checks again. Exit 1: still not enough, so don't
# deploy. The server is shared: nothing outside releases/ is touched.
set -euo pipefail

ROOT=${RFFM_WEB_ROOT:-/var/www/rffm.cloud}
MIN_MB=${RFFM_MIN_FREE_MB:-1024} # a release is a few MB; the rest is room for the other apps
cd "$ROOT"

free_mb() { df -Pk . | awk 'NR == 2 { print int($4 / 1024) }'; }

free=$(free_mb)
echo "disk: $free MB free, $MIN_MB MB needed"
if ((free < MIN_MB)); then
	echo "disk: too little space, removing old releases"
	# The lock rffm-release takes to switch and prune.
	exec 9>"$ROOT/.release.lock"
	flock -w 120 9 || { echo "another deploy or rollback is running" >&2; exit 1; }
	live=$(basename "$(readlink current)")
	rollback=""
	while read -r r; do
		[[ $r != "$live" && $r != placeholder ]] || continue
		# Newest first. The workflow uploads index.html last, so one without it was cut off.
		if [[ -z $rollback && -f releases/$r/index.html ]]; then
			rollback=$r
			continue
		fi
		rm -rf -- "releases/$r"
	done < <(ls -1t releases)
	free=$(free_mb)
	echo "disk: $free MB free after the clean-up"
fi
if ((free < MIN_MB)); then
	echo "Only $free MB free on the server, $MIN_MB MB needed. Nothing was deployed; the live release stays." >&2
	exit 1
fi
