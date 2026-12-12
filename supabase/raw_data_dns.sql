-- SOC-SQM DNS module schema
-- Safe to re-run. This script creates only raw_data_dns and does not modify
-- raw_data_wilayah, raw_data_sgw, or upload_batches.

create table if not exists public.raw_data_dns (
  id bigint generated always as identity primary key,
  uploaded_at timestamptz not null default now(),
  event_time timestamptz not null,
  sgw text not null,
  dns_query_delay_ms numeric,
  dns_query_fail_times numeric,
  dns_query_success_rate numeric
);

create unique index if not exists raw_data_dns_event_time_sgw_uidx
  on public.raw_data_dns (event_time, sgw);

create index if not exists raw_data_dns_event_time_idx
  on public.raw_data_dns (event_time);

alter table public.raw_data_dns enable row level security;

grant select, insert on table public.raw_data_dns to authenticated;
grant usage, select on sequence public.raw_data_dns_id_seq to authenticated;

drop policy if exists authenticated_read_dns on public.raw_data_dns;
create policy authenticated_read_dns
  on public.raw_data_dns
  for select
  to authenticated
  using (true);

drop policy if exists authenticated_insert_dns on public.raw_data_dns;
create policy authenticated_insert_dns
  on public.raw_data_dns
  for insert
  to authenticated
  with check (true);
