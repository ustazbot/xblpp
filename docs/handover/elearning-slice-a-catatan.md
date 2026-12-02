# Slice A (e-Learning kendiri): catatan binaan

Catatan untuk handover ke ICT KEMAS. Hanya keputusan dan workaround bukan-standard.
Label UI ialah "e-Learning"; "LMS" hanya dalam kod dan dokumen dalaman.

## Migration 0009 (`lms_topik_kuiz_progres`)

| # | Keputusan / workaround | Sebab |
|---|---|---|
| 1 | SQL 0009 disunting selepas `drizzle-kit generate`. `ADD COLUMN ... NOT NULL` ditukar kepada: tambah lajur (nullable), UPDATE untuk backfill, kemudian `SET NOT NULL`. | Jana drizzle akan gagal bila jadual ada data. |
| 2 | Backfill: `quizzes.kind = 'akhir'`; `quiz_attempts.attempt_no` ikut `row_number()` per (kuiz, peserta) mengikut `attempted_at`; `quiz_attempts.status = 'dihantar'`; `quiz_attempts.started_at = attempted_at`. | Semua baris sedia ada ialah cubaan yang sudah dihantar. |
| 3 | `quiz_attempts.score` dan `passed` dibenarkan NULL, dengan CHECK: NULL hanya bila `status = 'dalam_proses'`. | Cubaan dalam proses belum ada skor. Spec tidak menyebut ini. |
| 4 | Tambah partial unique index `quiz_attempts_satu_dalam_proses_uq` (quiz_id, user_id) WHERE status = 'dalam_proses'. | Tambahan kepada spec. Halang dua cubaan serentak dalam proses. |
| 5 | `courses.passing_score` DIBUANG (`DROP COLUMN`). | Syarat spec dipenuhi: tiada rujukan dalam `src/` atau `scripts/`. **Data lama akan hilang.** Belum disahkan sama ada staging atau prod ada nilai. |
| 6 | `course_modules.duration_minutes` ditukar kepada NULLABLE dan default dibuang. | Ikut spec. |
| 7 | REVOKE UPDATE, DELETE pada `core.audit_logs` TIDAK dibuat. | Role `xblpp_app` ialah owner jadual. Owner boleh GRANT semula kepada diri sendiri, jadi REVOKE tak menguatkuasakan apa-apa. Perlukan role owner berasingan. Keputusan Bos. |

## Ujian migration (throwaway Postgres 16, lokal)

- Jalankan migration 0000 hingga 0008, isi data contoh, kemudian jalankan 0009. Backfill betul.
- 11 ujian constraint: 8 gagal seperti dijangka, 3 berjaya seperti dijangka. Termasuk CHECK kandungan, CHECK fail lengkap, unique kuiz akhir, satu cubaan dalam proses, skor wajib bila dihantar, unique module_progress.
- Staging dahulu disemak (baca sahaja): 5 kursus, 0 topik, 0 kuiz, 0 cubaan, 0 pendaftaran, 0 kursus dengan `passing_score`, 0 kuiz berganda. Jadi migration selamat untuk staging.
- Prod belum disemak. Pertanyaan ke prod ditolak oleh pemeriksa kebenaran. Semak dulu sebelum prod.

## Deploy staging (gate 0009)

| # | Keputusan / workaround | Sebab |
|---|---|---|
| 8 | Deploy dari branch `elearning/slice-a-migration-0009` (bukan `main`), guna `gh workflow run deploy.yml --ref ... -f target=staging`. | Commit belum masuk `main`. Run manual langkau guard 8am–6pm, seperti dalam runbook. |
| 9 | Run pertama gagal di build (lint `no-unused-vars` pada `latihan.ts`). Diperbaiki dalam commit `7f3ed24`. Tiada perubahan DB sebab build gagal sebelum migrate. | `npx tsc` lulus tapi `next lint` belum dijalankan. Mulai sekarang jalankan `npx next lint` sebelum push. |
| 10 | Staging: migration 0000–0009 (10 rekod), 4 CHECK, partial unique index, `module_progress` wujud, `courses.passing_score` sudah tiada, health 200. | Pengesahan selepas deploy. |

Belum dibuat: merge branch ke `main`; `origin/staging` masih `43d085d`. Prod belum disentuh.

## Belum selesai (dari Langkah 0)

- Ujian mutasi logAudit di staging belum dibuat (perlu persetujuan dan akaun).
- logAudit dipanggil selepas insert tanpa transaksi. Keputusan Bos sama ada nak dibungkus dalam transaksi.
- Storage R2 belum wujud (tiada `storage.ts`, tiada SDK, tiada env).
- DNS: disahkan HawkDNS (NS `ns1/ns2.hawkdns.net`, semak 2026-12-03). Spec kata Shinjiru; sama ada Shinjiru masih registrar belum disahkan. Rekod `elearning.` dan `staging-elearning.` boleh ditambah di HawkDNS.
- `lms.` dan `staging-lms.` masih resolve ke `212.47.72.248` (semak 2026-12-03). Maka `lms.` dianggap LIVE sehingga konfigurasi Caddy disahkan. Jangan padam rekod atau vhost `lms.` tanpa keputusan Bos.

## Langkah 2 (subdomain elearning)

| # | Keputusan / workaround | Sebab |
|---|---|---|
| 11 | Label host `lms` / `staging-lms` ditukar kepada `elearning` / `staging-elearning` dalam `src/lib/host.ts`. Kunci `lms` dalam `switcherLinksFor` jadi `elearning`. | Spec Langkah 2. Label "LMS" tak boleh muncul dalam URL. |
| 12 | Tiada redirect dari `lms.`. Label dibuang dari peta, bukan dipetakan ke `elearning.`. | Spec: tak pernah didedahkan. Tapi runbook kata `lms.` LIVE, dan DNS semak 2026-12-03 masih resolve ke VPS. Konfigurasi Caddy belum disahkan. Lihat nota dalam `deploy.md`. |
| 13 | Caddy VPS dan rekod DNS belum diubah. Runbook dikemas kini dengan urutan langkah. | DNS oleh Bos (spec). Caddy reload menjejaskan 12 site lain, perlu baseline. |

Verifikasi: `npx tsc --noEmit` dan `npx next lint` lulus. Skrip routing ad-hoc
(11 kes: mapping dalaman, switcher, redirect silang, domain lama) lulus. Belum
diuji dalam browser (perlu DNS dan Caddy).
