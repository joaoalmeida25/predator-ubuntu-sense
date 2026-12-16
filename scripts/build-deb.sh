#!/usr/bin/env bash
set -euo pipefail
umask 022

cd "$(dirname -- "$0")/.."
export CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-$PWD/target}"
[[ "$CARGO_TARGET_DIR" = /* ]] || { echo "CARGO_TARGET_DIR must be absolute." >&2; exit 2; }
# Tauri's fixed bundle input paths are relative to the repository.
stage="$PWD/target/deb-inputs"
output="$CARGO_TARGET_DIR/release/bundle/deb"
features=()
case "${1:-}" in
  "")
    (( $# == 0 )) || exit 2
    unset PREDATOR_ENE_RGB_VALIDATION
    ;;
  --release-candidate)
    (( $# == 1 )) || exit 2
    # Exact configuration reviewed on the PHN16-73. Runtime checks still apply.
    features=(--features candidate-fan,candidate-fan-curve,candidate-lighting,candidate-lighting-targets,candidate-settings,candidate-hotkeys,candidate-fan-manual,candidate-battery-calibration)
    export PREDATOR_ENE_RGB_VALIDATION=1
    ;;
  *) echo "Usage: $0 [--release-candidate]" >&2; exit 2 ;;
esac
lock=$(sha256sum Cargo.lock)
cargo build --locked --release -p predatorctl -p predator-helper "${features[@]}"
mkdir -p "$stage"
for binary in predatorctl predator-helper; do
  install -m 0755 "$CARGO_TARGET_DIR/release/$binary" "$stage/$binary"
done
install -m 0644 apps/desktop/src-tauri/com.predatorubuntu.sense.packaged.policy "$stage/"
stamp=$(mktemp "$stage/.start.XXXXXX")
trap 'unlink "$stamp"' EXIT
(
  cd apps/desktop
  pnpm tauri build --bundles deb "${features[@]}" -- --locked
)
printf '%s\n' "$lock" | sha256sum --check -
mapfile -d '' archives < <(find "$output" -maxdepth 1 -type f -name '*.deb' -newer "$stamp" -print0)
if (( ${#archives[@]} != 1 )); then
  echo "Expected exactly one fresh Debian archive." >&2
  exit 1
fi
python3 -I scripts/verify_deb.py "${archives[0]}" --build-dir "$CARGO_TARGET_DIR/release"
