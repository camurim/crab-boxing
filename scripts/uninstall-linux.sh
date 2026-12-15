#!/usr/bin/env bash
set -euo pipefail

rm -f "${HOME}/.local/bin/crab-boxing"
rm -f "${HOME}/.local/share/applications/crab-boxing.desktop"
rm -f "${HOME}/.local/share/icons/hicolor/512x512/apps/crab-boxing.png"
rm -f "${HOME}/.local/share/icons/hicolor/192x192/apps/crab-boxing.png"

if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "${HOME}/.local/share/applications" 2>/dev/null || true
fi
if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  gtk-update-icon-cache -f -t "${HOME}/.local/share/icons/hicolor" 2>/dev/null || true
fi

echo "Crab Boxing removido com sucesso."
