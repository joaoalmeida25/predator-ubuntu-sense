#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname -- "$0")"
exec sudo /usr/bin/python3 -I managed_config.py install-policy
