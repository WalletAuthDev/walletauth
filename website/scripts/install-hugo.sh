#!/usr/bin/env bash
set -euo pipefail

destination=${1:?Set a tool installation directory}
version=0.172.3
case "$(uname -m)" in
  x86_64) architecture=amd64; sha=b05a8b1bb32e36b4e87e83b9f3ea26ccb1376c52385b9e9b919ddcf4832ad57f ;;
  aarch64) architecture=arm64; sha=a8b0618de7db91fddc5f865ad85a45e50722452a09b988a6b74c569ac6b5b931 ;;
  *) echo 'Unsupported architecture for pinned Hugo' >&2; exit 1 ;;
esac
archive="hugo_${version}_linux-${architecture}.tar.gz"
scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT
curl --fail --silent --show-error --location --max-time 90 \
  "https://github.com/gohugoio/hugo/releases/download/v$version/$archive" --output "$scratch/$archive"
printf '%s  %s\n' "$sha" "$scratch/$archive" | sha256sum --check --strict
mkdir -p "$destination"
tar -xzf "$scratch/$archive" -C "$destination" hugo
