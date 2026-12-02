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
- **Belum diuji** pada data staging atau prod. Pertanyaan baris pada staging dan prod ditolak oleh pemeriksa kebenaran, jadi kiraan sebenar tidak diketahui. Semak dulu sebelum gate staging: jika ada kuiz akhir berganda untuk satu kursus, atau nilai `courses.passing_score`, migration akan gagal atau data hilang.

## Belum selesai (dari Langkah 0)

- Ujian mutasi logAudit di staging belum dibuat (perlu persetujuan dan akaun).
- logAudit dipanggil selepas insert tanpa transaksi. Keputusan Bos sama ada nak dibungkus dalam transaksi.
- Storage R2 belum wujud (tiada `storage.ts`, tiada SDK, tiada env).
- DNS: spec kata Shinjiru, runbook kata zon ialah HawkDNS. Sahkan sebelum tambah rekod `elearning.` dan `staging-elearning.`.
