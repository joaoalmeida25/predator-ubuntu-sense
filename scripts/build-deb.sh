#!/usr/bin/env bash
set -euo pipefail
umask 022

cd "$(dirname -- "$0")/.."
export CARGO_TARGET_DIR="$PWD/target"
stage="$CARGO_TARGET_DIR/deb-inputs"
output="$CARGO_TARGET_DIR/release/bundle/deb"
lock=$(sha256sum Cargo.lock)
cargo build --locked --release -p predatorctl -p predator-helper
mkdir -p "$stage"
for binary in predatorctl predator-helper; do
  install -m 0755 "$CARGO_TARGET_DIR/release/$binary" "$stage/$binary"
done
install -m 0644 apps/desktop/src-tauri/com.predatorubuntu.sense.packaged.policy "$stage/"
stamp=$(mktemp "$stage/.start.XXXXXX")
trap 'unlink "$stamp"' EXIT
(
  cd apps/desktop
  pnpm tauri build --bundles deb -- --locked
)
printf '%s\n' "$lock" | sha256sum --check -
mapfile -d '' archives < <(find "$output" -maxdepth 1 -type f -name '*.deb' -newer "$stamp" -print0)
if (( ${#archives[@]} != 1 )); then
  echo "Expected exactly one fresh Debian archive." >&2
  exit 1
fi
python3 -I scripts/verify_deb.py "${archives[0]}"
