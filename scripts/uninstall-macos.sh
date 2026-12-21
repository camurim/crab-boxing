#!/usr/bin/env bash
set -euo pipefail

INSTALL_DIR="${HOME}/Applications/CrabBoxing"
DESKTOP_LINK="${HOME}/Desktop/Crab Boxing.command"

rm -f "${DESKTOP_LINK}"
rm -rf "${INSTALL_DIR}"

echo "Crab Boxing removido com sucesso do macOS."
