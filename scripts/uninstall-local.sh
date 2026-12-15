#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname -- "$0")/.."
exec sudo /usr/bin/python3 -I scripts/managed_config.py remove-local
