-- Ops sekali jalan: pisahkan pemilik core.audit_logs daripada role app (xblpp_app).
-- Jalankan sebagai superuser (postgres). Idempotent: selamat diulang.
--
-- Kenapa perlu: pemilik jadual ada hak penuh walaupun REVOKE dibuat.
-- Sebelum ni pemilik ialah xblpp_app, jadi REVOKE UPDATE/DELETE tak berkuat kuasa.
--
-- Kesan:
--   * xblpp_app: SELECT dan INSERT sahaja pada core.audit_logs.
--   * UPDATE dan DELETE pada audit_logs ditolak untuk app.
--   * Migration biasa (xblpp_app) tak boleh ALTER audit_logs lagi. Jalankan
--     perubahan skema jadual ini sebagai postgres sahaja.
--
-- Cara jalan:
--   docker exec -i gerakops_pg psql -U postgres -d xblpp_prod -v ON_ERROR_STOP=1 -f - < scripts/ops/audit-logs-owner.sql

begin;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'xblpp_owner') then
    create role xblpp_owner nologin;
  end if;
end
$$;

alter table core.audit_logs owner to xblpp_owner;
revoke all on core.audit_logs from public;
revoke all on core.audit_logs from xblpp_app;
grant select, insert on core.audit_logs to xblpp_app;

-- Pengesahan: transaksi gagal (rollback) jika syarat tak dipenuhi.
do $$
declare
  owner_name text;
begin
  select pg_get_userbyid(c.relowner)
    into owner_name
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'core' and c.relname = 'audit_logs';

  if owner_name is distinct from 'xblpp_owner' then
    raise exception 'pemilik core.audit_logs ialah %, bukan xblpp_owner', owner_name;
  end if;
  if has_table_privilege('xblpp_app', 'core.audit_logs', 'UPDATE')
     or has_table_privilege('xblpp_app', 'core.audit_logs', 'DELETE') then
    raise exception 'xblpp_app masih boleh UPDATE/DELETE core.audit_logs';
  end if;
  if not (has_table_privilege('xblpp_app', 'core.audit_logs', 'INSERT')
          and has_table_privilege('xblpp_app', 'core.audit_logs', 'SELECT')) then
    raise exception 'xblpp_app kehilangan INSERT/SELECT pada core.audit_logs';
  end if;
end
$$;

commit;
