#!/usr/bin/env bash
# Put the site online. The copy from before is kept on the server, and so is every visit.
#   ./deploy.sh          test, build, back up, upload
#   ./deploy.sh --dry    only say which files would change
set -euo pipefail
cd "$(dirname "$0")"

host=cb-hostitbro
site=neura-huskml.maverickspectrum.com
# Files the server has of its own.
keep=(--exclude .well-known --exclude cgi-bin --exclude php.ini --exclude .user.ini --exclude error_log)

npx vitest run
npm run build
if [[ "${1:-}" == "--dry" ]]; then
  rsync -azn --delete --itemize-changes "${keep[@]}" -e ssh dist/ "$host:$site/"
  exit
fi

backup="neura-backups/$(date +%Y-%m-%d-%H%M%S)"
ssh "$host" "mkdir -p '$backup' && cp -a '$site/.' '$backup/'"
rsync -az --delete-after "${keep[@]}" -e ssh dist/ "$host:$site/"
echo "Online: https://$site"
echo "The version before is in ~/$backup"
