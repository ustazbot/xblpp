# Backup & Restore — xBLPP

Rujuk PRD v3.1 Seksyen 5.5 (backup & DR) + Seksyen 7.1 (backup encryption WAJIB
sebab `core.user_service_records` simpan IC).

## Ringkasan

| Item | Spesifikasi |
|---|---|
| Skrip | `scripts/backup.sh` (repo) → deploy ke `/opt/xblpp/backup/backup.sh` (VPS) |
| Jadual | Cron `0 2 * * *` (2 pagi UTC — VPS jalan UTC) |
| DB dibackup | `xblpp_prod`, `xblpp_staging` (per-DB dump, bukan whole-cluster) |
| Enkripsi | GPG symmetric AES256 (bukan `age` — `gpg` dah terpasang atas VPS dikongsi, elak tambah pakej baharu) |
| Kunci enkripsi | `/opt/xblpp/secrets/backup_encryption_key.txt` (root-only, 600) — **berasingan** dari credential DB (`pg_app.env`) dan R2 |
| Retention | 30 hari harian (`local/daily/`) + 12 bulan bulanan (`local/monthly/`, salinan hari pertama tiap bulan) |
| Storan tempatan | `/opt/xblpp/backup/local/{daily,monthly}/` — fallback bila R2 gagal/belum sedia |
| Storan luaran | PC rumah (external disk `/media/astro/DATA/xblpp-backup/`), ditarik (pull) dari VPS oleh `scripts/backup-pull-pc.sh` — rujuk seksyen "Salinan off-site: PC rumah" bawah. R2 tidak digunakan. |
| Log | `/var/log/xblpp/backup.log` |

## Prosedur restore (diuji, rujuk log di bawah)

Restore ke DB **throwaway**, JANGAN restore terus ke `xblpp_prod`/`xblpp_staging`
sedia ada (elak timpa data semasa) — buat DB baharu, sahkan integriti, baru
putuskan langkah seterusnya (cth. rename/swap jika restore ni gantikan DB rosak).

```bash
# 1. Decrypt + gunzip
TMP_SQL=$(mktemp /tmp/xblpp-restore-XXXX.sql)
gpg --batch --yes --decrypt \
  --passphrase-file /opt/xblpp/secrets/backup_encryption_key.txt \
  /opt/xblpp/backup/local/daily/<fail>.sql.gz.gpg | gunzip > "${TMP_SQL}"

# 2. Cipta DB sasaran (throwaway untuk ujian; nama sebenar untuk restore sebenar)
docker exec gerakops_pg psql -U postgres -c "CREATE DATABASE xblpp_restore_test OWNER xblpp_app;"

# 3. Restore
docker exec -i gerakops_pg psql -U xblpp_app -d xblpp_restore_test -v ON_ERROR_STOP=1 < "${TMP_SQL}"

# 4. Sahkan integriti — banding row count dengan DB sumber
docker exec gerakops_pg psql -U xblpp_app -d xblpp_restore_test -c "SELECT count(*) FROM core.users;"

# 5. Buang DB ujian + fail decrypted (JANGAN biar .sql plaintext bertahan)
docker exec gerakops_pg psql -U postgres -c "DROP DATABASE xblpp_restore_test;"
rm -f "${TMP_SQL}"
```

## Salinan off-site: PC rumah (pull)

PC rumah (Linux Mint, external disk `/media/astro/DATA`) tarik salinan dari VPS. PC yang sambung keluar, jadi VPS tak perlu tahu alamat PC dan tiada port dibuka di rumah.

Kunci SSH untuk pull ialah **kunci khusus**, bukan `gerakops_vps` (itu kunci root untuk deploy). User `xblpp-backup` di VPS boleh baca `/opt/xblpp/backup/local` sahaja (melalui group, mode 750 pada parent). Tiada tulis, tiada sudo, tiada kata laluan. Kunci didaftar dengan `restrict` (lihat had di bawah).

### Setup (sekali sahaja)

**A. PC rumah: jana kunci**

```bash
ssh-keygen -t ed25519 -f ~/.ssh/xblpp_backup_pull -N "" -C "pc-rumah-xblpp-pull"
cat ~/.ssh/xblpp_backup_pull.pub
```

**B. VPS gerakops: cipta user khusus dan benarkan baca direktori backup (guna `sudo`)**

```bash
sudo useradd -m -s /bin/bash xblpp-backup
sudo passwd -l xblpp-backup                       # tiada login kata laluan
sudo chgrp xblpp-backup /opt/xblpp/backup          # root:xblpp-backup
sudo chmod 750 /opt/xblpp/backup                   # user lain tiada akses
sudo install -d -o xblpp-backup -g xblpp-backup -m 700 /home/xblpp-backup/.ssh
sudo tee /home/xblpp-backup/.ssh/authorized_keys >/dev/null <<'EOF'
restrict ssh-ed25519 <TAMPAL_PUBLIC_KEY_DARI_LANGKAH_A> pc-rumah-xblpp-pull
EOF
sudo chown xblpp-backup:xblpp-backup /home/xblpp-backup/.ssh/authorized_keys
sudo chmod 600 /home/xblpp-backup/.ssh/authorized_keys
```

Sahkan akses baca: `sudo -u xblpp-backup ls /opt/xblpp/backup/local/daily`.

**Kenapa tiada `command=`?** Percubaan `command="/usr/bin/rrsync -ro /opt/xblpp/backup/local"` pada rsync 3.2.8 gagal dengan `post-realpath open failed (race detected)` walaupun path wujud dan boleh dibaca. Percubaan `command="rsync --server --sender ..."` terus pun gagal dengan `protocol incompatibility`. Kedua-duanya tak diselesaikan. Jadi kunci guna `restrict` sahaja. Lihat had keselamatan di bawah.

**C. PC rumah: ujian dry-run**

```bash
rsync -rltvn -e "ssh -i ~/.ssh/xblpp_backup_pull -o BatchMode=yes" \
  xblpp-backup@212.47.72.248:/opt/xblpp/backup/local/ /media/astro/DATA/xblpp-backup/
```

Kalau senarai fail muncul tanpa ralat, jalan betul. `-n` ialah dry-run, tiada fail ditulis.

**D. PC rumah: cron (11:30 MYT = 03:30 UTC, lepas backup VPS pukul 02:00 UTC)**

Cron guna masa tempatan PC (Malaysia, UTC+8). Backup VPS jalan 02:00 UTC = 10:00 MYT, jadi pull pukul 11:30 MYT beri jarak 90 minit:

```bash
crontab -e
# tambah:
30 11 * * * /home/astro/all-project/claude-project/client-project/xBLPP/scripts/backup-pull-pc.sh
```

Log ada di `~/.local/state/xblpp-backup-pull.log`. Cron dah dipasang pada PC (2026-12-03). Pull pertama berjaya: 72 fail, 732K.

### Had yang perlu diingat

- **Had keselamatan kunci:** sebab tiada `command=`, sesiapa yang pegang kunci privat `~/.ssh/xblpp_backup_pull` boleh dapat shell sebagai `xblpp-backup` di VPS. User ni hanya boleh baca direktori backup (fail GPG terenkripsi), tak boleh tulis dan tak ada sudo. Jaga kunci privat PC. Pengerasan kemudian: pasang `acl` dan semak semula rrsync, atau guna `ForceCommand` dalam `sshd_config` (perlu uji dulu).
- PC mesti hidup pada masa cron. Kalau PC off, pull terlepas. Salinan di VPS tetap ada, dan pull seterusnya ambil semula (rsync tak padam fail lama). Untuk pastikan tak terlepas, set `Persistent=true` dalam systemd timer, atau biarkan PC tak tidur.
- Disk `DATA` berformat NTFS (`fuseblk`). Berfungsi untuk fail dump, tapi tiada Unix permission. Pertimbangkan reformat ke ext4 bila ada peluang.
- Kunci enkripsi GPG (`/opt/xblpp/secrets/backup_encryption_key.txt`) **masih hanya di VPS**. Tanpa salinan luar, backup di PC tak boleh di-decrypt bila VPS hilang. Salin kunci ke password manager sebelum anggap off-site selesai.

## Log ujian restore

| Tarikh | Dijalankan oleh | Sumber dump | Sasaran | Keputusan | Nota |
|---|---|---|---|---|---|
| 2026-07-20 | Claude Code (Fasa 0 Langkah 9) | `xblpp_staging_2026-07-20.sql.gz.gpg` (backup manual pertama) | `xblpp_restore_test` (throwaway, dibuang selepas) | ✅ LULUS | Row count restored == sumber tepat semua table diperiksa: venues 7/7, facilities 8/8, courses 5/5, users 20/20, negeri 16/16, daerah 128/128. GPG decrypt + gunzip + psql restore semua jalan tanpa ralat. |

**Ujian restore seterusnya WAJIB bulanan** (metrik gate G3, PRD Seksyen 3/12) — tambah baris baharu jadual di atas setiap kali.

## Isu diketahui / tindakan tertunggak

1. **Bucket R2 khusus xBLPP belum provision** (PRD Seksyen 15 #6, status Tertunggak). Backup automation cuba push ke `r2:xblpp-backups/daily/` tapi gagal (`403 Forbidden`) sebab bucket/kredential tak wujud lagi — skrip log amaran dan **teruskan** (bukan crash), backup tempatan tetap berjaya. Sebelum go-live: cipta bucket R2 khusus xBLPP (bukan kongsi bucket GerakOps — data KEMAS tak patut bercampur dengan data client kempen politik lain), kemaskini `R2_REMOTE` dalam `backup.sh` jika nama berbeza.
2. **Backup fail** (`rsync /var/xblpp/files → R2`) belum ditambah dalam `backup.sh` — direktori `/var/xblpp/files` masih kosong (ciri upload fail belum dibina, Fasa 1a+). Tambah langkah rsync bila ciri upload fail wujud.
3. Retention `mtime +365` untuk `monthly/` ialah heuristik mudah (bukan tepat "12 bulan kalendar") — cukup untuk tujuan, semak semula jika perlu ketepatan lebih.
