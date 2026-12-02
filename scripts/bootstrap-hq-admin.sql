-- Bootstrap HQ admin pertama (prod / staging yang kosong).
-- Guna sekali sahaja. Password sebenar TAK masuk SQL — hantar argon2id hash sahaja.
-- forcePasswordChange = true, jadi admin wajib tukar password selepas login pertama.
--
-- Jalankan (contoh prod):
--   docker exec -i gerakops_pg psql -U postgres -d xblpp_prod \
--     -v email='admin@contoh.gov.my' -v nama='Nama Penuh' -v hash='$argon2id$...' \
--     -f - < scripts/bootstrap-hq-admin.sql
--
-- Untuk dry-run, tukar "commit;" di hujung kepada "rollback;".

\set ON_ERROR_STOP on
begin;

-- Cipta user + rekod audit serentak. Audit hanya ditulis bila user BARU dicipta
-- (re-run tak duplicate). user_id audit = null sebab tiada sesi log masuk (bootstrap).
with new_user as (
  insert into core.users (id, email, password_hash, nama, status, force_password_change)
  select gen_random_uuid(), :'email', :'hash', :'nama', 'aktif', true
  where exists (select 1 from core.roles where code = 'hq_admin')
    and not exists (select 1 from core.users where email = :'email')
  returning id
)
insert into core.audit_logs (id, user_id, action, entity_type, entity_id, after)
select gen_random_uuid(), null, 'bootstrap_hq_admin', 'user', nu.id,
       jsonb_build_object('email', :'email', 'nama', :'nama', 'role', 'hq_admin')
from new_user nu;

insert into core.user_roles (id, user_id, role_id)
select gen_random_uuid(), u.id, r.id
from core.users u
join core.roles r on r.code = 'hq_admin'
where u.email = :'email'
  and not exists (
    select 1 from core.user_roles ur where ur.user_id = u.id and ur.role_id = r.id
  );

-- Semakan: mesti keluar 1 baris dengan role hq_admin.
select u.email, u.status, u.force_password_change, r.code as role
from core.users u
join core.user_roles ur on ur.user_id = u.id
join core.roles r on r.id = ur.role_id
where u.email = :'email';

commit;
