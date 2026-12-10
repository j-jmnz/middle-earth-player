#!/usr/bin/env bash
# Installs apt packages on an Ubuntu runner. A runner image can come with no Ubuntu archive in its apt sources (only the
# third-party repositories), and apt then locates no package; when the lists name no Ubuntu origin after the update, this
# adds the archive of the image's release and reads the lists again. With no package it only makes the archive known.
# Usage: apt-install.sh [apt-get install options] [<package>...]
set -euo pipefail

sudo apt-get update -q
if ! apt-cache policy | grep -q 'o=Ubuntu'; then
  codename=$(. /etc/os-release && echo "$VERSION_CODENAME")
  case "$(dpkg --print-architecture)" in
    amd64 | i386) uri=http://archive.ubuntu.com/ubuntu ;;
    *) uri=http://ports.ubuntu.com/ubuntu-ports ;;
  esac
  echo "::warning::The runner's apt sources hold no Ubuntu archive; adding the one for $codename"
  sudo tee /etc/apt/sources.list.d/ubuntu-archive.sources > /dev/null <<SOURCES
Types: deb
URIs: $uri
Suites: $codename $codename-updates $codename-security
Components: main universe
Signed-By: /usr/share/keyrings/ubuntu-archive-keyring.gpg
SOURCES
  sudo apt-get update -q
fi
for arg in "$@"; do
  case "$arg" in
    -*) ;;
    *) exec sudo apt-get install -y -q "$@" ;;
  esac
done
