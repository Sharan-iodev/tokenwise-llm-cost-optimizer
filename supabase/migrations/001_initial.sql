create extension if not exists pgcrypto;
create table if not exists public.reports (
 id uuid primary key default gen_random_uuid(),
 public_id text unique not null default encode(extensions.gen_random_bytes(9),'hex'),
 payload jsonb not null,
 monthly_savings numeric not null default 0,
 created_at timestamptz not null default now(),
 expires_at timestamptz
);
create table if not exists public.leads (
 id uuid primary key default gen_random_uuid(),
 report_id uuid references public.reports(id) on delete set null,
 email text not null,
 company text,
 role text,
 spend_band text,
 created_at timestamptz not null default now()
);
alter table public.reports enable row level security;
alter table public.leads enable row level security;
create policy "deny anon report access" on public.reports for all to anon using (false) with check (false);
create policy "deny anon lead access" on public.leads for all to anon using (false) with check (false);
create table if not exists public.intake_budget (
  usage_day date not null default (now() at time zone 'utc')::date,
  ip_hash text not null,
  requests integer not null default 0,
  estimated_usd numeric(12,6) not null default 0,
  primary key (usage_day, ip_hash)
);
alter table public.intake_budget enable row level security;
revoke all on public.intake_budget from anon, authenticated;

create or replace function public.reserve_intake_budget(p_ip_hash text, p_estimated_usd numeric)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_day date := (now() at time zone 'utc')::date;
  v_ip_requests integer;
  v_total numeric;
begin
  perform pg_advisory_xact_lock(hashtext(v_day::text));
  insert into public.intake_budget (usage_day, ip_hash, requests, estimated_usd)
  values (v_day, p_ip_hash, 0, 0) on conflict (usage_day, ip_hash) do nothing;
  select requests into v_ip_requests from public.intake_budget
    where usage_day = v_day and ip_hash = p_ip_hash for update;
  select coalesce(sum(estimated_usd), 0) into v_total from public.intake_budget where usage_day = v_day;
  if v_ip_requests >= 8 or v_total + p_estimated_usd > 4.50 then
    return jsonb_build_object('allowed', false, 'reason', 'daily_limit');
  end if;
  update public.intake_budget set requests = requests + 1, estimated_usd = estimated_usd + p_estimated_usd
    where usage_day = v_day and ip_hash = p_ip_hash;
  return jsonb_build_object('allowed', true, 'remaining_estimated_budget', 4.50 - v_total - p_estimated_usd);
end; $$;
revoke all on function public.reserve_intake_budget(text, numeric) from public, anon, authenticated;
grant execute on function public.reserve_intake_budget(text, numeric) to service_role;
