#!/bin/sh
set -eu
export CLAM_DB="${CLAM_DB:-/home/node/av}"
mkdir -p "$CLAM_DB"
printf 'DatabaseDirectory %s\nDatabaseMirror database.clamav.net\nDatabaseOwner node\n' "$CLAM_DB" > /home/node/freshclam.conf
refresh() {
  freshclam --config-file=/home/node/freshclam.conf --stdout
}
refresh
(while sleep 21600; do refresh || echo "ClamAV update failed" >&2; done) &
exec node server.js
