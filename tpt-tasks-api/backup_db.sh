#!/usr/bin/env bash
# Backup consistente do banco SQLite (modo WAL) com criptografia opcional e retenção de 30 dias.
set -euo pipefail

DB_PATH="${DB_PATH:-/srv/tpt-tasks-api/data/tpt_tasks.db}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/tpt-tasks-api}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
AGE_RECIPIENT="${AGE_RECIPIENT:-}"
GPG_RECIPIENT="${GPG_RECIPIENT:-}"

if ! command -v sqlite3 >/dev/null 2>&1; then
  echo "Erro: comando 'sqlite3' não encontrado." >&2
  exit 1
fi

if [ ! -f "${DB_PATH}" ]; then
  echo "Erro: banco SQLite não encontrado em '${DB_PATH}'." >&2
  exit 1
fi

mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}"

STAMP="$(date -u +%Y%m%d-%H%M%SZ)"
RAW_BACKUP="${BACKUP_DIR}/tpt_tasks-${STAMP}.db"

# .backup cria snapshot consistente com WAL ativo sem copiar -wal/-shm soltos
sqlite3 "${DB_PATH}" ".timeout 5000" ".backup '${RAW_BACKUP}'"
chmod 600 "${RAW_BACKUP}"

if [ -n "${AGE_RECIPIENT}" ] && command -v age >/dev/null 2>&1; then
  age -r "${AGE_RECIPIENT}" -o "${RAW_BACKUP}.age" "${RAW_BACKUP}"
  chmod 600 "${RAW_BACKUP}.age"
  rm -f "${RAW_BACKUP}"
elif [ -n "${GPG_RECIPIENT}" ] && command -v gpg >/dev/null 2>&1; then
  gpg --batch --yes --encrypt --recipient "${GPG_RECIPIENT}" --output "${RAW_BACKUP}.gpg" "${RAW_BACKUP}"
  chmod 600 "${RAW_BACKUP}.gpg"
  rm -f "${RAW_BACKUP}"
fi

# Remove backups mais antigos que RETENTION_DAYS
find "${BACKUP_DIR}" -maxdepth 1 -type f \( -name "tpt_tasks-*.db" -o -name "tpt_tasks-*.db.age" -o -name "tpt_tasks-*.db.gpg" \) -mtime +"${RETENTION_DAYS}" -delete

echo "Backup consistente concluído em ${BACKUP_DIR} (retenção: ${RETENTION_DAYS} dias)."
