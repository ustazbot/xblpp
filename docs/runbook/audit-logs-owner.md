# Pemilik `core.audit_logs`: pisah dari role app

**Status:** dijalankan pada staging dan prod (2026-12-03), sebagai postgres, mengikut "Cara jalan" di bawah. Pengesahan: `xblpp_owner` jadi pemilik, `xblpp_app` UPDATE/DELETE ditolak, health 200.

## Kenapa

`core.audit_logs` mesti append-only. Sebelum ni pemilik jadual ialah `xblpp_app`
(role yang sama dipakai app). Pemilik jadual ada hak penuh walaupun ada
`REVOKE`, jadi `REVOKE UPDATE/DELETE` tak menguatkuasakan apa-apa.

## Apa yang dibuat

Skrip: [`scripts/ops/audit-logs-owner.sql`](../../scripts/ops/audit-logs-owner.sql)

- Cipta role `xblpp_owner` (`NOLOGIN`, tiada password).
- Tukar pemilik `core.audit_logs` kepada `xblpp_owner`.
- `xblpp_app`: `SELECT` dan `INSERT` sahaja. `UPDATE`, `DELETE`, `TRUNCATE`, `ALTER` ditolak.
- Blok pengesahan dalam skrip; transaksi rollback jika syarat tak dipenuhi.
- Idempotent: boleh diulang dengan selamat.

## Cara jalan (sebagai superuser)

Migration biasa tak boleh buat ini kerana `xblpp_app` tak ada `CREATEROLE`.

```bash
ssh -i ~/.ssh/<kunci-admin> root@<IP-VPS> \
  'docker exec -i gerakops_pg psql -U postgres -d xblpp_<staging|prod> -v ON_ERROR_STOP=1' \
  < scripts/ops/audit-logs-owner.sql
```

## Kesan sampingan

- Migration masa depan yang `ALTER` atau `DROP` `core.audit_logs` mesti dijalankan
  sebagai `postgres`. Migration biasa (`xblpp_app`) akan gagal dengan
  "must be owner".
- App tak terjejas: kod hanya `INSERT` dan `SELECT` pada jadual ini.

## Pengesahan

- Pada Postgres 16 throwaway: `SELECT` dan `INSERT` berjaya, `UPDATE`, `DELETE`,
  `TRUNCATE`, `ALTER` ditolak untuk `xblpp_app`. Skrip diulang dua kali tanpa ralat.
- Sebelum skrip: `UPDATE` oleh `xblpp_app` berjaya (celah dibuktikan).

## Rollback

Tukar pemilik kembali kepada `xblpp_app` dan `GRANT ALL` semula:

```sql
alter table core.audit_logs owner to xblpp_app;
grant all on core.audit_logs to xblpp_app;
```
