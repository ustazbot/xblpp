#!/usr/bin/env bash
# backup-pull-pc.sh — tarik backup xBLPP dari VPS gerakops ke external disk PC rumah.
#
# Jalan di PC rumah (cron). PC yang sambung keluar ke VPS, jadi tiada port
# forwarding diperlukan. Fail backup sudah dienkrip GPG oleh scripts/backup.sh
# di VPS; script ni tak decrypt apa-apa dan tak simpan kunci enkripsi.
#
# Setup: rujuk docs/runbook/backup-restore.md, seksyen "Salinan off-site: PC rumah".
set -euo pipefail

VPS_USER="${VPS_USER:-xblpp-backup}"
VPS_HOST="${VPS_HOST:-212.47.72.248}"
SSH_KEY="${SSH_KEY:-$HOME/.ssh/xblpp_backup_pull}"
REMOTE_DIR="/opt/xblpp/backup/local"
DISK_MOUNT="${DISK_MOUNT:-/media/astro/DATA}"
DEST_ROOT="${DEST_ROOT:-$DISK_MOUNT/xblpp-backup}"
LOG_DIR="$HOME/.local/state"
LOG="$LOG_DIR/xblpp-backup-pull.log"

mkdir -p "$LOG_DIR"
exec >>"$LOG" 2>&1
trap 'echo "RALAT: pull gagal (exit $?) pada $(date -u +%Y-%m-%dT%H:%M:%SZ)"' ERR
echo "==> Pull run: $(date -u +%Y-%m-%dT%H:%M:%SZ)"

# Guard: jangan tulis ke root disk kalau external disk tak ter-mount
if ! mountpoint -q "$DISK_MOUNT"; then
  echo "RALAT: $DISK_MOUNT tak ter-mount — pull dibatalkan"
  exit 1
fi
mkdir -p "$DEST_ROOT/daily" "$DEST_ROOT/monthly"

# Tanpa --delete: salinan di PC kekal walaupun VPS dah padam fail lama.
# --no-perms/--no-owner/--no-group sebab disk NTFS (fuseblk) tak simpan Unix perms.
rsync -rlt --partial --timeout=120 --no-perms --no-owner --no-group \
  -e "ssh -i $SSH_KEY -o BatchMode=yes" \
  "$VPS_USER@$VPS_HOST:$REMOTE_DIR/" "$DEST_ROOT/"

# Retention di PC: 30 hari harian + 365 hari bulanan (sama dengan VPS)
find "$DEST_ROOT/daily" -name "*.sql.gz.gpg" -mtime +30 -delete
find "$DEST_ROOT/monthly" -name "*.sql.gz.gpg" -mtime +365 -delete

echo "==> Pull selesai. Jumlah fail di disk: $(find "$DEST_ROOT" -name '*.sql.gz.gpg' | wc -l)"
