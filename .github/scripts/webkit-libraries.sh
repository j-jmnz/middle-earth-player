#!/usr/bin/env bash
# Installs the system libraries Playwright's WebKit needs on an Ubuntu runner (`playwright install-deps webkit`), with the
# packages kept in $1 so a cache of that folder saves their download (.github/actions/webkit-libraries; docs/releasing.md,
# Caches). The runner's Ubuntu mirror now and then gives a few kB a second or stops, and the 176 MB of packages then took
# from 25 minutes to the job's whole hour. So apt tries a stopped file again, each attempt ends after four minutes, and a
# stopped attempt is run again: the next one keeps the packages the last one finished.
# Playwright runs as root under `timeout`, which then ends apt with it: a stop sent by the runner's user does not reach
# the apt that sudo started.
# Usage: webkit-libraries.sh <folder for the packages>
set -euo pipefail

debs=$1
attempts=3
limit=240

sudo mkdir -p "$debs/partial"
sudo tee /etc/apt/apt.conf.d/99webkit-libraries > /dev/null <<CONF
Dir::Cache::archives "$debs";
APT::Keep-Downloaded-Packages "true";
Acquire::Retries "3";
Acquire::http::Timeout "20";
Acquire::https::Timeout "20";
CONF

# Playwright installs through apt, which needs the Ubuntu archive in the sources.
"$(dirname "$0")/apt-install.sh"

node=$(command -v node)
installed=false
for attempt in $(seq "$attempts"); do
  if sudo timeout --kill-after=10 "$limit" "$node" node_modules/playwright/cli.js install-deps webkit; then
    installed=true
    break
  fi
  echo "::warning::WebKit's libraries were not installed in attempt $attempt of $attempts (stopped after $limit seconds, or apt failed)"
  # A stop in the middle of an install leaves packages unpacked and not configured.
  sudo dpkg --configure -a || true
done

# The packages no mirror offers any more (an older version of one that was updated) leave the folder, so the cache does
# not grow; the runner's user owns the rest, so the cache step can read them.
sudo apt-get autoclean -q -y > /dev/null || true
sudo chown -R "$(id -u):$(id -g)" "$debs"
echo "$(find "$debs" -maxdepth 1 -name '*.deb' | wc -l) packages, $(du -sh "$debs" | cut -f1), in $debs"

if [ "$installed" != true ]; then
  echo "::error::WebKit's libraries could not be installed in $attempts attempts; the Ubuntu mirror may be slow: run the job again"
  exit 1
fi
