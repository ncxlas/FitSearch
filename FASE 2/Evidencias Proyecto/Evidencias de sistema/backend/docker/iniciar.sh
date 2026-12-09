#!/bin/sh
set -eu

# Railway monta los volúmenes como root; la API continúa ejecutándose como node.
if [ "$(id -u)" -eq 0 ]; then
  for carpeta in "${VERIFICATION_STORAGE_DIR:-/app/backend/storage/verificaciones}" "${DOCUMENTS_STORAGE_DIR:-/app/backend/storage/documentos}"; do
    mkdir -p "$carpeta"
    chown -R node:node "$carpeta"
  done
  exec gosu node sh docker/migrar.sh
fi

exec sh docker/migrar.sh
