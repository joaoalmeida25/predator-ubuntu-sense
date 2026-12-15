#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname -- "$0")/.."
export CARGO_TARGET_DIR="$PWD/target"
cargo build --locked --release -p predatorctl -p predator-helper
exec sudo /usr/bin/python3 -I scripts/managed_config.py install-local
