-- 003_fix_reports_public_id_default.sql
-- Fixes report saving and public report retrieval without weakening RLS:
-- 1. Schema-qualifies pgcrypto's gen_random_bytes() in the extensions schema
--    for databases created before 001_initial.sql was updated.
-- 2. Grants least-privilege DML permissions to service_role on public.reports
--    and public.leads (anon and authenticated receive no data permissions;
--    RLS remains enabled on all tables).

alter table public.reports
  alter column public_id set default encode(extensions.gen_random_bytes(9), 'hex');

grant select, insert, delete on table public.reports to service_role;
grant select, insert, update on table public.leads to service_role;
