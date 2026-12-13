#!/usr/bin/env bash
# Dev-only: user-space webkit2gtk-4.1 dev libs on Debian/Ubuntu without sudo. Usage: scripts/user-sysroot.sh setup | source scripts/user-sysroot.sh env
set -euo pipefail
S="${TAURI_SYSROOT:-$HOME/.local/tauri-sysroot}"
PKGS="libwebkit2gtk-4.1-dev libjavascriptcoregtk-4.1-dev libsoup-3.0-dev libgtk-3-dev librsvg2-dev libssl-dev libxdo-dev"

setup() {
  mkdir -p "$S/debs" && cd "$S/debs"
  # shellcheck disable=SC2086
  apt-cache depends --recurse --no-recommends --no-suggests --no-conflicts --no-breaks --no-replaces --no-enhances $PKGS \
    | grep '^[a-z0-9]' | sort -u | while read -r p; do
      dpkg-query -W -f='${Status}' "$p" 2>/dev/null | grep -q 'install ok installed' || echo "$p"
    done | xargs apt-get download
  for deb in ./*.deb; do dpkg -x "$deb" "$S"; done
  relink_system_libs
}

# Runtime libs already installed system-wide were not downloaded: re-point their dangling dev symlinks.
relink_system_libs() {
  local dir="$S/usr/lib/x86_64-linux-gnu" link target
  for link in "$dir"/*.so; do
    [ -L "$link" ] && [ ! -e "$link" ] || continue
    target="/usr/lib/x86_64-linux-gnu/$(basename "$(readlink "$link")")"
    [ -e "$target" ] && ln -sf "$target" "$link"
  done
}

env_vars() {
  export PKG_CONFIG_PATH="$S/usr/lib/x86_64-linux-gnu/pkgconfig:$S/usr/share/pkgconfig"
  export PKG_CONFIG_SYSROOT_DIR="$S"
  export RUSTFLAGS="-L native=$S/usr/lib/x86_64-linux-gnu${RUSTFLAGS:+ $RUSTFLAGS}"
  export LD_LIBRARY_PATH="$S/usr/lib/x86_64-linux-gnu${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
}

case "${1:-}" in
  setup) setup ;;
  env) env_vars ;;
  *) echo "usage: user-sysroot.sh setup | env (source it)" >&2; exit 2 ;;
esac
