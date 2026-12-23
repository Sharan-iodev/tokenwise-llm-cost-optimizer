-- 002_backend_hardening.sql
-- Preserves 001_initial.sql schema while adding:
-- 1. Separate per-IP rate limiting for report saves (decoupled from AI intake budget)
-- 2. Duplicate lead handling (payload_hash + submission_count)
-- 3. Helpful query indexes
-- 4. Non-negative guard on reserve_intake_budget estimated USD

alter table public.reports
  add column if not exists payload_hash text;

alter table public.leads
  add column if not exists payload_hash text,
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists submission_count integer not null default 1;

create index if not exists reports_created_at_idx on public.reports (created_at desc);
create index if not exists reports_payload_hash_idx on public.reports (payload_hash) where payload_hash is not null;
create index if not exists leads_report_id_idx on public.leads (report_id);
create index if not exists leads_email_idx on public.leads (lower(email));
create unique index if not exists leads_email_payload_hash_uidx
  on public.leads (lower(email), payload_hash)
  where payload_hash is not null;

-- Keep report-save rate limits separate from the AI intake budget table.
create table if not exists public.report_save_limits (
  usage_day date not null default (now() at time zone 'utc')::date,
  ip_hash text not null,
  saves integer not null default 0,
  primary key (usage_day, ip_hash)
);

alter table public.report_save_limits enable row level security;
revoke all on public.report_save_limits from public, anon, authenticated;

create or replace function public.reserve_report_save(p_ip_hash text, p_daily_limit integer default 15)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day date := (now() at time zone 'utc')::date;
  v_saves integer;
  v_limit integer := greatest(1, least(coalesce(p_daily_limit, 15), 100));
begin
  perform pg_advisory_xact_lock(hashtext('report_save:' || v_day::text || ':' || p_ip_hash));
  insert into public.report_save_limits (usage_day, ip_hash, saves)
    values (v_day, p_ip_hash, 0)
    on conflict (usage_day, ip_hash) do nothing;
  select saves into v_saves
    from public.report_save_limits
    where usage_day = v_day and ip_hash = p_ip_hash
    for update;
  if v_saves >= v_limit then
    return jsonb_build_object('allowed', false, 'reason', 'daily_save_limit');
  end if;
  update public.report_save_limits
    set saves = saves + 1
    where usage_day = v_day and ip_hash = p_ip_hash;
  return jsonb_build_object('allowed', true, 'remaining', v_limit - v_saves - 1);
end;
$$;

revoke all on function public.reserve_report_save(text, integer) from public, anon, authenticated;
grant execute on function public.reserve_report_save(text, integer) to service_role;

-- Harden reserve_intake_budget: reject negative cost reservations and guard input.
create or replace function public.reserve_intake_budget(p_ip_hash text, p_estimated_usd numeric)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day date := (now() at time zone 'utc')::date;
  v_ip_requests integer;
  v_total numeric;
  v_cost numeric := greatest(0, coalesce(p_estimated_usd, 0));
  v_cap numeric := 4.50;
begin
  if p_ip_hash is null or length(trim(p_ip_hash)) = 0 then
    return jsonb_build_object('allowed', false, 'reason', 'invalid_client');
  end if;
  perform pg_advisory_xact_lock(hashtext('intake_budget:' || v_day::text));
  insert into public.intake_budget (usage_day, ip_hash, requests, estimated_usd)
    values (v_day, p_ip_hash, 0, 0)
    on conflict (usage_day, ip_hash) do nothing;
  select requests into v_ip_requests
    from public.intake_budget
    where usage_day = v_day and ip_hash = p_ip_hash
    for update;
  select coalesce(sum(estimated_usd), 0) into v_total
    from public.intake_budget
    where usage_day = v_day;
  if v_ip_requests >= 8 or v_total + v_cost > v_cap then
    return jsonb_build_object('allowed', false, 'reason', 'daily_limit');
  end if;
  update public.intake_budget
    set requests = requests + 1, estimated_usd = estimated_usd + v_cost
    where usage_day = v_day and ip_hash = p_ip_hash;
  return jsonb_build_object(
    'allowed', true,
    'remaining_requests', 8 - v_ip_requests - 1,
    'remaining_estimated_budget', v_cap - v_total - v_cost
  );
end;
$$;

revoke all on function public.reserve_intake_budget(text, numeric) from public, anon, authenticated;
grant execute on function public.reserve_intake_budget(text, numeric) to service_role;
